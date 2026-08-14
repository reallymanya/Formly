from fastapi.testclient import TestClient


def setup_results(client: TestClient) -> tuple[dict, list[dict], list[str]]:
    form = client.post("/api/v1/forms", json={"title": "Product pulse"}).json()
    questions = [
        client.post(
            f"/api/v1/forms/{form['id']}/questions",
            json={"type": "yes_no", "prompt": "Would you recommend us?"},
        ).json(),
        client.post(
            f"/api/v1/forms/{form['id']}/questions",
            json={"type": "rating", "prompt": "Overall rating", "rating_max": 5},
        ).json(),
        client.post(
            f"/api/v1/forms/{form['id']}/questions",
            json={"type": "short_text", "prompt": "Anything else?"},
        ).json(),
    ]
    published = client.post(f"/api/v1/forms/{form['id']}/publish").json()
    response_ids = []
    for yes_no, rating, comment in [("Yes", 5, "Great"), ("No", 3, None)]:
        answers = [
            {"question_id": questions[0]["id"], "value": yes_no},
            {"question_id": questions[1]["id"], "value": rating},
        ]
        if comment:
            answers.append({"question_id": questions[2]["id"], "value": comment})
        response = client.post(
            f"/api/v1/public/forms/{published['public_id']}/responses",
            json={"answers": answers},
        )
        response_ids.append(response.json()["id"])
    return published, questions, response_ids


def test_response_list_and_detail(client: TestClient) -> None:
    form, questions, response_ids = setup_results(client)

    listed = client.get(f"/api/v1/forms/{form['id']}/responses")
    assert listed.status_code == 200
    assert len(listed.json()) == 2
    assert listed.json()[0]["id"] == response_ids[-1]
    assert listed.json()[0]["answered_count"] == 2

    detail = client.get(f"/api/v1/forms/{form['id']}/responses/{response_ids[0]}")
    assert detail.status_code == 200
    assert [answer["question_id"] for answer in detail.json()["answers"]] == [
        question["id"] for question in questions
    ]
    assert [answer["value"] for answer in detail.json()["answers"]] == [
        "Yes",
        5,
        "Great",
    ]


def test_results_summary_counts_and_averages(client: TestClient) -> None:
    form, _, _ = setup_results(client)
    response = client.get(f"/api/v1/forms/{form['id']}/results/summary")

    assert response.status_code == 200
    summary = response.json()
    assert summary["total_responses"] == 2
    yes_no = summary["questions"][0]
    assert yes_no["buckets"] == [
        {"label": "Yes", "count": 1, "percentage": 50.0},
        {"label": "No", "count": 1, "percentage": 50.0},
    ]
    rating = summary["questions"][1]
    assert rating["average"] == 4.0
    assert rating["answered_count"] == 2
    text = summary["questions"][2]
    assert text["answered_count"] == 1
    assert text["unanswered_count"] == 1


def test_missing_form_and_response_return_not_found(client: TestClient) -> None:
    form = client.post("/api/v1/forms", json={"title": "No responses"}).json()
    assert client.get("/api/v1/forms/missing/responses").status_code == 404
    response = client.get(f"/api/v1/forms/{form['id']}/responses/missing")
    assert response.status_code == 404
    assert response.json()["detail"] == "Response missing was not found"


def test_export_responses_as_csv(client: TestClient) -> None:
    form, _, _ = setup_results(client)
    response = client.get(f"/api/v1/forms/{form['id']}/responses/export.csv")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert response.headers["content-disposition"] == (
        'attachment; filename="product-pulse-responses.csv"'
    )
    rows = response.text.splitlines()
    assert rows[0] == (
        "response_id,submitted_at,Would you recommend us?,Overall rating,Anything else?"
    )
    assert len(rows) == 3
    assert "No,3," in rows[1]
    assert "Yes,5,Great" in rows[2]


def test_csv_export_escapes_spreadsheet_formulas(client: TestClient) -> None:
    form = client.post("/api/v1/forms", json={"title": "Safe export"}).json()
    question = client.post(
        f"/api/v1/forms/{form['id']}/questions",
        json={"type": "short_text", "prompt": "Comment"},
    ).json()
    published = client.post(f"/api/v1/forms/{form['id']}/publish").json()
    client.post(
        f"/api/v1/public/forms/{published['public_id']}/responses",
        json={"answers": [{"question_id": question["id"], "value": "=1+1"}]},
    )

    exported = client.get(f"/api/v1/forms/{form['id']}/responses/export.csv")
    assert "'=1+1" in exported.text
