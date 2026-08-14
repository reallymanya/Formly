import pytest
from fastapi.testclient import TestClient


def create_form(client: TestClient, title: str = "Customer feedback") -> dict:
    response = client.post("/api/v1/forms", json={"title": title})
    assert response.status_code == 201
    return response.json()


def create_question(client: TestClient, form_id: str, payload: dict) -> dict:
    response = client.post(f"/api/v1/forms/{form_id}/questions", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.parametrize(
    ("question_type", "configuration"),
    [
        ("short_text", {}),
        ("long_text", {}),
        ("multiple_choice", {"choices": ["Very easy", "Okay", "Difficult"]}),
        ("dropdown", {"choices": ["Design", "Engineering"]}),
        ("email", {}),
        ("number", {}),
        ("yes_no", {}),
        ("rating", {"rating_max": 10, "rating_icon": "heart"}),
    ],
)
def test_create_all_required_question_types(
    client: TestClient, question_type: str, configuration: dict
) -> None:
    form = create_form(client, f"{question_type} form")
    question = create_question(
        client,
        form["id"],
        {
            "type": question_type,
            "prompt": "  Tell us something  ",
            "description": "  Helpful context  ",
            "required": True,
            **configuration,
        },
    )

    assert question["type"] == question_type
    assert question["prompt"] == "Tell us something"
    assert question["description"] == "Helpful context"
    assert question["required"] is True
    assert question["position"] == 0
    assert question["choices"] == configuration.get("choices")
    assert question["rating_max"] == configuration.get("rating_max")
    assert question["rating_icon"] == configuration.get("rating_icon")


def test_question_configuration_is_type_safe(client: TestClient) -> None:
    form = create_form(client)

    missing_choices = client.post(
        f"/api/v1/forms/{form['id']}/questions",
        json={"type": "multiple_choice", "prompt": "Choose one"},
    )
    unsupported_choices = client.post(
        f"/api/v1/forms/{form['id']}/questions",
        json={"type": "email", "prompt": "Your email", "choices": ["a", "b"]},
    )
    invalid_rating = client.post(
        f"/api/v1/forms/{form['id']}/questions",
        json={"type": "rating", "prompt": "Rate us", "rating_max": 7},
    )
    duplicate_choices = client.post(
        f"/api/v1/forms/{form['id']}/questions",
        json={"type": "dropdown", "prompt": "Team", "choices": ["Design", "design"]},
    )

    assert missing_choices.status_code == 422
    assert unsupported_choices.status_code == 422
    assert invalid_rating.status_code == 422
    assert duplicate_choices.status_code == 422


def test_edit_duplicate_reorder_and_delete_questions(client: TestClient) -> None:
    form = create_form(client)
    first = create_question(
        client,
        form["id"],
        {"type": "short_text", "prompt": "Your name"},
    )
    second = create_question(
        client,
        form["id"],
        {"type": "rating", "prompt": "Rate the visit", "rating_max": 5},
    )
    third = create_question(
        client,
        form["id"],
        {"type": "yes_no", "prompt": "Visit again?"},
    )

    updated = client.patch(
        f"/api/v1/forms/{form['id']}/questions/{first['id']}",
        json={
            "type": "multiple_choice",
            "prompt": "Choose a role",
            "choices": ["Designer", "Engineer"],
            "required": True,
        },
    )
    assert updated.status_code == 200
    assert updated.json()["choices"] == ["Designer", "Engineer"]

    duplicated = client.post(
        f"/api/v1/forms/{form['id']}/questions/{first['id']}/duplicate"
    )
    assert duplicated.status_code == 201
    duplicate = duplicated.json()
    assert duplicate["position"] == 1
    assert duplicate["choices"] == ["Designer", "Engineer"]

    order = [third["id"], first["id"], second["id"], duplicate["id"]]
    reordered = client.put(
        f"/api/v1/forms/{form['id']}/questions/order",
        json={"question_ids": order},
    )
    assert reordered.status_code == 200
    assert [question["id"] for question in reordered.json()] == order
    assert [question["position"] for question in reordered.json()] == [0, 1, 2, 3]

    deleted = client.delete(
        f"/api/v1/forms/{form['id']}/questions/{first['id']}"
    )
    assert deleted.status_code == 204
    remaining = client.get(f"/api/v1/forms/{form['id']}/questions").json()
    assert [question["position"] for question in remaining] == [0, 1, 2]
    assert [question["id"] for question in remaining] == [
        third["id"],
        second["id"],
        duplicate["id"],
    ]


def test_reorder_requires_every_question_exactly_once(client: TestClient) -> None:
    form = create_form(client)
    question = create_question(
        client, form["id"], {"type": "email", "prompt": "Email address"}
    )

    duplicate = client.put(
        f"/api/v1/forms/{form['id']}/questions/order",
        json={"question_ids": [question["id"], question["id"]]},
    )
    missing = client.put(
        f"/api/v1/forms/{form['id']}/questions/order",
        json={"question_ids": ["missing"]},
    )

    assert duplicate.status_code == 422
    assert missing.status_code == 422


def test_question_must_belong_to_route_form(client: TestClient) -> None:
    first_form = create_form(client, "First")
    second_form = create_form(client, "Second")
    question = create_question(
        client, first_form["id"], {"type": "long_text", "prompt": "Feedback"}
    )

    response = client.patch(
        f"/api/v1/forms/{second_form['id']}/questions/{question['id']}",
        json={"prompt": "Wrong form"},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == f"Question {question['id']} was not found"


def test_duplicate_form_copies_its_question_definition(client: TestClient) -> None:
    form = create_form(client)
    create_question(
        client,
        form["id"],
        {
            "type": "dropdown",
            "prompt": "Choose a department",
            "choices": ["Product", "Sales"],
            "required": True,
        },
    )

    duplicate = client.post(f"/api/v1/forms/{form['id']}/duplicate").json()
    copied_questions = client.get(
        f"/api/v1/forms/{duplicate['id']}/questions"
    ).json()

    assert len(copied_questions) == 1
    assert copied_questions[0]["prompt"] == "Choose a department"
    assert copied_questions[0]["choices"] == ["Product", "Sales"]
    assert copied_questions[0]["required"] is True


def test_rating_icon_can_be_changed_and_is_copied(client: TestClient) -> None:
    form = create_form(client)
    rating = create_question(
        client,
        form["id"],
        {
            "type": "rating",
            "prompt": "Rate the experience",
            "rating_max": 5,
            "rating_icon": "star",
        },
    )

    updated = client.patch(
        f"/api/v1/forms/{form['id']}/questions/{rating['id']}",
        json={"rating_icon": "trophy"},
    )
    assert updated.status_code == 200
    assert updated.json()["rating_icon"] == "trophy"

    duplicated = client.post(
        f"/api/v1/forms/{form['id']}/questions/{rating['id']}/duplicate"
    )
    assert duplicated.status_code == 201
    assert duplicated.json()["rating_icon"] == "trophy"
