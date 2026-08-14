from fastapi.testclient import TestClient


def create_published_form(client: TestClient) -> tuple[dict, list[dict]]:
    form = client.post("/api/v1/forms", json={"title": "Candidate check-in"}).json()
    questions = [
        client.post(
            f"/api/v1/forms/{form['id']}/questions",
            json={"type": "short_text", "prompt": "Your name", "required": True},
        ).json(),
        client.post(
            f"/api/v1/forms/{form['id']}/questions",
            json={"type": "email", "prompt": "Your email", "required": True},
        ).json(),
        client.post(
            f"/api/v1/forms/{form['id']}/questions",
            json={
                "type": "multiple_choice",
                "prompt": "Preferred role",
                "choices": ["Frontend", "Backend"],
            },
        ).json(),
        client.post(
            f"/api/v1/forms/{form['id']}/questions",
            json={"type": "rating", "prompt": "Rate us", "rating_max": 5},
        ).json(),
    ]
    published = client.post(f"/api/v1/forms/{form['id']}/publish").json()
    return published, questions


def test_public_form_only_exposes_published_definition(client: TestClient) -> None:
    draft = client.post("/api/v1/forms", json={"title": "Draft only"}).json()
    assert client.get(f"/api/v1/public/forms/{draft['id']}").status_code == 404

    form, questions = create_published_form(client)
    response = client.get(f"/api/v1/public/forms/{form['public_id']}")

    assert response.status_code == 200
    assert response.json()["title"] == "Candidate check-in"
    assert [item["id"] for item in response.json()["questions"]] == [
        question["id"] for question in questions
    ]
    assert "form_id" not in response.json()["questions"][0]
    assert response.json()["theme_background_color"] == "#f6f1e8"
    assert response.json()["thank_you_heading"] == "Thank you for sharing."


def test_public_form_exposes_saved_experience_settings(client: TestClient) -> None:
    form, _ = create_published_form(client)
    settings = {
        "theme_background_color": "#f1f7f3",
        "theme_text_color": "#173c31",
        "theme_accent_color": "#f06d5d",
        "theme_button_color": "#245b49",
        "thank_you_heading": "Thanks for helping.",
        "thank_you_description": "We will use this to improve the next interview.",
        "thank_you_button_label": "Back to careers",
        "thank_you_button_url": "/",
    }
    client.patch(f"/api/v1/forms/{form['id']}/settings", json=settings)

    public_form = client.get(f"/api/v1/public/forms/{form['public_id']}")
    assert public_form.status_code == 200
    assert {key: public_form.json()[key] for key in settings} == settings


def test_valid_submission_persists_and_increments_response_count(client: TestClient) -> None:
    form, questions = create_published_form(client)
    response = client.post(
        f"/api/v1/public/forms/{form['public_id']}/responses",
        json={
            "answers": [
                {"question_id": questions[0]["id"], "value": "Manya"},
                {"question_id": questions[1]["id"], "value": "manya@example.com"},
                {"question_id": questions[2]["id"], "value": "Frontend"},
                {"question_id": questions[3]["id"], "value": 5},
            ]
        },
    )

    assert response.status_code == 201
    assert response.json()["answered_count"] == 4
    refreshed = client.get(f"/api/v1/forms/{form['id']}").json()
    assert refreshed["response_count"] == 1


def test_submission_rejects_missing_and_invalid_answers_atomically(client: TestClient) -> None:
    form, questions = create_published_form(client)
    response = client.post(
        f"/api/v1/public/forms/{form['public_id']}/responses",
        json={
            "answers": [
                {"question_id": questions[1]["id"], "value": "not-an-email"},
                {"question_id": questions[2]["id"], "value": "Unknown"},
                {"question_id": questions[3]["id"], "value": 9},
            ]
        },
    )

    assert response.status_code == 422
    errors = {item["question_id"]: item["message"] for item in response.json()["detail"]}
    assert errors[questions[0]["id"]] == "This question is required"
    assert errors[questions[1]["id"]] == "Enter a valid email address"
    assert errors[questions[2]["id"]] == "Choose one of the available options"
    assert errors[questions[3]["id"]] == "Rating must be between 1 and 5"
    refreshed = client.get(f"/api/v1/forms/{form['id']}").json()
    assert refreshed["response_count"] == 0


def test_unpublished_form_cannot_receive_responses(client: TestClient) -> None:
    form, questions = create_published_form(client)
    client.post(f"/api/v1/forms/{form['id']}/unpublish")

    response = client.post(
        f"/api/v1/public/forms/{form['public_id']}/responses",
        json={"answers": [{"question_id": questions[0]["id"], "value": "Manya"}]},
    )

    assert response.status_code == 404
