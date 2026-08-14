from fastapi.testclient import TestClient


def create_form(client: TestClient, title: str = "Customer feedback") -> dict:
    response = client.post("/api/v1/forms", json={"title": title})
    assert response.status_code == 201
    return response.json()


def add_question(client: TestClient, form_id: str) -> None:
    response = client.post(
        f"/api/v1/forms/{form_id}/questions",
        json={"type": "short_text", "prompt": "What should we call you?"},
    )
    assert response.status_code == 201


def test_form_crud_lifecycle(client: TestClient) -> None:
    created = create_form(client)
    assert created["status"] == "draft"
    assert created["response_count"] == 0
    assert created["share_path"] is None

    listed = client.get("/api/v1/forms")
    assert listed.status_code == 200
    assert [form["id"] for form in listed.json()] == [created["id"]]

    renamed = client.patch(
        f"/api/v1/forms/{created['id']}", json={"title": "Product research"}
    )
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "Product research"

    duplicated = client.post(f"/api/v1/forms/{created['id']}/duplicate")
    assert duplicated.status_code == 201
    assert duplicated.json()["title"] == "Product research (copy)"
    assert duplicated.json()["status"] == "draft"

    deleted = client.delete(f"/api/v1/forms/{created['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/forms/{created['id']}").status_code == 404


def test_publish_and_unpublish_preserve_share_id(client: TestClient) -> None:
    created = create_form(client, "Event registration")
    add_question(client, created["id"])

    published = client.post(f"/api/v1/forms/{created['id']}/publish")
    assert published.status_code == 200
    assert published.json()["status"] == "published"
    assert published.json()["share_path"].startswith("/f/")
    first_public_id = published.json()["public_id"]

    unpublished = client.post(f"/api/v1/forms/{created['id']}/unpublish")
    assert unpublished.status_code == 200
    assert unpublished.json()["status"] == "draft"
    assert unpublished.json()["share_path"] is None

    republished = client.post(f"/api/v1/forms/{created['id']}/publish")
    assert republished.json()["public_id"] == first_public_id


def test_publish_rejects_an_empty_form(client: TestClient) -> None:
    created = create_form(client, "Empty form")

    response = client.post(f"/api/v1/forms/{created['id']}/publish")

    assert response.status_code == 409
    assert "add at least one question" in response.json()["detail"]


def test_title_validation_rejects_blank_or_long_values(client: TestClient) -> None:
    blank = client.post("/api/v1/forms", json={"title": "   "})
    too_long = client.post("/api/v1/forms", json={"title": "x" * 121})

    assert blank.status_code == 422
    assert too_long.status_code == 422


def test_missing_form_actions_return_not_found(client: TestClient) -> None:
    response = client.post("/api/v1/forms/missing/publish")

    assert response.status_code == 404
    assert response.json()["detail"] == "Form missing was not found"


def test_form_settings_persist_and_are_duplicated(client: TestClient) -> None:
    created = create_form(client, "Branded survey")
    settings = {
        "theme_background_color": "#fff4e8",
        "theme_text_color": "#21352b",
        "theme_accent_color": "#ff845c",
        "theme_button_color": "#215c47",
        "thank_you_heading": "You made our day.",
        "thank_you_description": "Your feedback is now with our product team.",
        "thank_you_button_label": "Visit our site",
        "thank_you_button_url": "https://example.com",
    }

    updated = client.patch(f"/api/v1/forms/{created['id']}/settings", json=settings)
    assert updated.status_code == 200
    assert {key: updated.json()[key] for key in settings} == settings

    duplicate = client.post(f"/api/v1/forms/{created['id']}/duplicate")
    assert duplicate.status_code == 201
    assert {key: duplicate.json()[key] for key in settings} == settings


def test_form_settings_validate_colors_and_button_pair(client: TestClient) -> None:
    created = create_form(client)
    settings = {
        "theme_background_color": "cream",
        "theme_text_color": "#17211d",
        "theme_accent_color": "#ff725e",
        "theme_button_color": "#17211d",
        "thank_you_heading": "Thanks",
        "thank_you_description": "Received.",
        "thank_you_button_label": "Continue",
        "thank_you_button_url": None,
    }

    response = client.patch(f"/api/v1/forms/{created['id']}/settings", json=settings)
    assert response.status_code == 422


def test_form_settings_normalize_a_website_without_protocol(client: TestClient) -> None:
    created = create_form(client)
    settings = {
        "theme_background_color": "#f6f1e8",
        "theme_text_color": "#17211d",
        "theme_accent_color": "#ff725e",
        "theme_button_color": "#17211d",
        "thank_you_heading": "Thanks",
        "thank_you_description": "Received.",
        "thank_you_button_label": "Visit our site",
        "thank_you_button_url": "example.com/next",
    }

    response = client.patch(f"/api/v1/forms/{created['id']}/settings", json=settings)

    assert response.status_code == 200
    assert response.json()["thank_you_button_url"] == "https://example.com/next"
