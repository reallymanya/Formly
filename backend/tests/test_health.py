from fastapi.testclient import TestClient


def test_health_check_reports_database_connection(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "form-builder-api",
        "database": "connected",
    }


def test_openapi_contains_health_contract(client: TestClient) -> None:
    response = client.get("/openapi.json")

    assert response.status_code == 200
    assert "/api/v1/health" in response.json()["paths"]
