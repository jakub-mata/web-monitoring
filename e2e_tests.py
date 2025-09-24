import pytest
import requests
import time
import uuid
from datetime import datetime, timedelta

# Configuration
BASE_URL = "http://localhost:8080"
API_BASE = f"{BASE_URL}/api/v1"
HOST_NAME_1 = "deno.com"
HOST_NAME_2 = "google.com"
URL = "https://google.com"
WAITING_TIME = 60

# Headers
HEADERS = {
    "Content-Type": "application/json"
}

# Global variables to store created IDs
created_projects = []
created_monitors = []


def get_iso_timestamp(offset_seconds=0):
    """Return current time in ISO 8601 format with optional offset."""
    dt = datetime.utcnow() + timedelta(seconds=offset_seconds)
    return dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ")


# --------------------------
# Utility: Clean up resources
# --------------------------
def cleanup():
    """Clean up any leftover resources."""
    for monitor_id, project_id in created_monitors:
        try:
            requests.delete(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", headers=HEADERS)
        except:
            pass

    for project_id in created_projects:
        try:
            requests.delete(f"{API_BASE}/projects/{project_id}", headers=HEADERS)
        except:
            pass


# --------------------------
# Fixtures
# --------------------------
@pytest.fixture(scope="module", autouse=True)
def setup_and_teardown():
    """Ensure clean state before and after all tests."""
    cleanup()  # Clean up before tests
    yield
    cleanup()  # Clean up after tests


# --------------------------
# Helper: Validate schema
# --------------------------
def validate_project_schema(project):
    assert "_id" in project
    assert "label" in project
    assert "description" in project
    assert "tags" in project
    assert isinstance(project["tags"], list)
    if "userId" in project:
        assert isinstance(project["userId"], str)


def validate_monitor_schema(monitor):
    assert "_id" in monitor
    assert "projectId" in monitor
    assert "label" in monitor
    assert "periodicity" in monitor
    assert "type" in monitor
    assert "badgeLabel" in monitor
    assert "type" in monitor
    assert "params" in monitor


def validate_status_schema(status):
    assert "monitor_id" in status
    assert "date" in status
    assert "ok" in status
    assert "response_time" in status


# --------------------------
# Tests
# --------------------------

def test_create_project():
    """Test POST /projects"""
    payload = {
        "userId": f"user_{uuid.uuid4().hex[:8]}",
        "label": "Test Project",
        "description": "A project for testing",
        "tags": ["e2e", "test"],
        "createdAt": get_iso_timestamp(),
        "updatedAt": get_iso_timestamp()
    }

    response = requests.post(f"{API_BASE}/projects", json=payload, headers=HEADERS)
    assert response.status_code == 201, f"Failed to create project: {response.text}"
    data = response.json()
    assert "id" in data
    project_id = data["id"]
    created_projects.append(project_id)

    # Now GET the project to validate full schema
    response = requests.get(f"{API_BASE}/projects/{project_id}", headers=HEADERS)
    assert response.status_code == 200
    project = response.json()
    validate_project_schema(project)
    assert project["label"] == payload["label"]
    assert project["description"] == payload["description"]


def test_get_project():
    """Test GET /projects/{id}"""
    project_id = created_projects[-1]
    response = requests.get(f"{API_BASE}/projects/{project_id}", headers=HEADERS)
    assert response.status_code == 200
    project = response.json()
    validate_project_schema(project)
    assert project["_id"] == project_id


def test_list_projects():
    """Test GET /projects"""
    response = requests.get(f"{API_BASE}/projects", headers=HEADERS)
    assert response.status_code == 200
    projects = response.json()
    assert isinstance(projects, list)
    assert len(projects) > 0
    # At least one project should match our created one
    found = any(p.get("_id", {}) == created_projects[-1] for p in projects)
    assert found, "Created project not found in list"


def test_update_project():
    """Test PUT /projects/{id}"""
    project_id = created_projects[-1]
    payload = {
        "_id": project_id,
        "userId": f"user_{uuid.uuid4().hex[:8]}",
        "label": "Updated Project",
        "description": "Updated description",
        "tags": ["updated", "e2e"],
        "createdAt": get_iso_timestamp(-100),
        "updatedAt": get_iso_timestamp()
    }

    response = requests.put(f"{API_BASE}/projects/{project_id}", json=payload, headers=HEADERS)
    assert response.status_code == 200

    # Verify update
    response = requests.get(f"{API_BASE}/projects/{project_id}", headers=HEADERS)
    assert response.status_code == 200
    project = response.json()
    assert project["label"] == "Updated Project"
    assert project["description"] == "Updated description"
    assert project["tags"] == ["updated", "e2e"]

def test_create_web_monitor():
    """Test POST /projects/{id}/monitors"""
    project_id = created_projects[-1]
    payload = {
        "projectId": project_id,
        "label": "Test Monitor",
        "periodicity": 20,
        "type": "website",
        "params": {
            "url": URL,
            "checkStatus": True,
            "keywords": ["google"],
        },
        "badgeLabel": "web-check",
        "createdAt": get_iso_timestamp(),
        "updatedAt": get_iso_timestamp()
    }

    response = requests.post(f"{API_BASE}/projects/{project_id}/monitors", json=payload, headers=HEADERS)
    assert response.status_code == 201, f"Failed to create monitor: {response.text}"
    data = response.json()
    assert "id" in data
    monitor_id = data["id"]
    created_monitors.append((monitor_id, project_id))

    # GET monitor to validate
    response = requests.get(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", headers=HEADERS)
    assert response.status_code == 200
    monitor = response.json()
    validate_monitor_schema(monitor)
    assert monitor["label"] == payload["label"]
    assert monitor["periodicity"] == 20
    assert monitor["type"] == payload["type"]


def test_create_ping_monitor():
    """Test POST /projects/{id}/monitors"""
    project_id = created_projects[-1]
    payload = {
        "projectId": project_id,
        "label": "Test Monitor",
        "periodicity": 60,
        "type": "ping",
        "params": {
            "host": HOST_NAME_1,
            "port": 80,
        },
        "badgeLabel": "web-check",
        "createdAt": get_iso_timestamp(),
        "updatedAt": get_iso_timestamp()
    }

    response = requests.post(f"{API_BASE}/projects/{project_id}/monitors", json=payload, headers=HEADERS)
    assert response.status_code == 201, f"Failed to create monitor: {response.text}"
    data = response.json()
    assert "id" in data
    monitor_id = data["id"]
    created_monitors.append((monitor_id, project_id))

    # GET monitor to validate
    response = requests.get(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", headers=HEADERS)
    assert response.status_code == 200
    monitor = response.json()
    validate_monitor_schema(monitor)
    assert monitor["label"] == payload["label"]
    assert monitor["periodicity"] == 60
    assert monitor["type"] == payload["type"]

def test_get_monitor():
    """Test GET /projects/{projectId}/monitors/{monitorId}"""
    project_id = created_projects[-1]
    monitor_id = created_monitors[-1][0]
    response = requests.get(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", headers=HEADERS)
    assert response.status_code == 200
    monitor = response.json()
    validate_monitor_schema(monitor)
    assert monitor["_id"] == monitor_id


def test_list_monitors():
    """Test GET /projects/{id}/monitors"""
    project_id = created_projects[-1]
    response = requests.get(f"{API_BASE}/projects/{project_id}/monitors", headers=HEADERS)
    assert response.status_code == 200
    monitors = response.json()
    assert isinstance(monitors, list)
    assert len(monitors) >= 1
    found = any(m.get("_id", {}) == created_monitors[-1][0] for m in monitors)
    assert found, "Created monitor not found in list"

@pytest.mark.order(after="test_create_ping_monitor")
def test_update_monitor():
    """Test PUT /projects/{id}/monitors/{id}"""
    project_id = created_projects[-1]
    monitor_id = created_monitors[-1][0]
    payload = {
        "_id": monitor_id,
        "projectId": project_id,
        "label": "Updated Monitor",
        "periodicity": 10,
        "type": "ping",
        "params": {
            "host": HOST_NAME_2,
            "port": 80,
        },
        "badgeLabel": "updated-check",
        "createdAt": get_iso_timestamp(-200),
        "updatedAt": get_iso_timestamp()
    }

    response = requests.put(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", json=payload, headers=HEADERS)
    assert response.status_code == 200

    # Verify
    response = requests.get(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", headers=HEADERS)
    assert response.status_code == 200
    monitor = response.json()
    assert monitor["label"] == "Updated Monitor"
    assert monitor["periodicity"] == 10
    assert monitor["type"] == "ping"

@pytest.mark.order(after="test_update_monitor")
def test_add_status_entries():
    """Simulate adding status entries for testing /status endpoint"""
    monitor_id = created_monitors[-1][0]
    project_id = created_projects[-1]

    # Define time range
    now = datetime.utcnow()
    from_time = int((now - timedelta(minutes=5)).timestamp() * 1000)
    to_time = int((now + timedelta(minutes=1)).timestamp() * 1000)

    # Insert 3 fake statuses (assumes your API allows creating status via other means or this is simulated)
    # Since there's no POST /status in the spec, we assume status is auto-generated or backend-populated.
    # So we just wait a bit and assume some statuses exist.
    print(f"Waiting {WAITING_TIME} seconds for status generation...")
    time.sleep(WAITING_TIME)

    # Now fetch statuses
    response = requests.get(
        f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}/status",
        headers=HEADERS
    )
    assert response.status_code == 200
    statuses = response.json()
    assert isinstance(statuses, list)
    for s in statuses:
        print(s)
        validate_status_schema(s)
    # We can't guarantee count, but at least check schema if any exist
    if statuses:
        global status_monitor_id
        status_monitor_id = statuses[0]["monitor_id"]
        assert status_monitor_id == monitor_id

@pytest.mark.order(after="test_add_status_entries")
def test_filter_status_by_time():
    """Test GET /status with `from` and `to` query parameters"""
    project_id = created_projects[-1]
    monitor_id = created_monitors[-1][0]

    # Use recent timestamps
    now = datetime.utcnow()
    from_ts = int((now - timedelta(minutes=10)).timestamp() * 1000)
    to_ts = int((now + timedelta(minutes=1)).timestamp() * 1000)

    response = requests.get(
        f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}/status",
        params={"from": from_ts, "to": to_ts},
        headers=HEADERS
    )
    assert response.status_code == 200
    statuses = response.json()
    assert isinstance(statuses, list)
    for s in statuses:
        validate_status_schema(s)
        # Optional: parse date and validate within range
        status_time = datetime.strptime(s["date"], "%Y-%m-%dT%H:%M:%S.%fZ")
        status_ms = int(status_time.timestamp() * 1000)
        assert from_ts <= status_ms <= to_ts

@pytest.mark.order(after="test_filter_status_by_time")
def test_badge_url():
    monitor_id, project_id = created_monitors[-1]
    response = requests.get(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}/badge", headers=HEADERS)
    badge_url = response.json()
    print(f"Badge url: {badge_url}")
    assert response.status_code == 200


@pytest.mark.order(after="test_badge_url")
def test_delete_monitor():
    """Test DELETE /projects/{id}/monitors/{id}"""
    monitor_id, project_id = created_monitors.pop()
    response = requests.delete(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", headers=HEADERS)
    assert response.status_code == 204

    # Verify it's gone
    response = requests.get(f"{API_BASE}/projects/{project_id}/monitors/{monitor_id}", headers=HEADERS)
    assert response.status_code == 404

@pytest.mark.order(after="test_delete_monitor")
def test_delete_project():
    """Test DELETE /projects/{id}"""
    project_id = created_projects.pop()
    response = requests.delete(f"{API_BASE}/projects/{project_id}", headers=HEADERS)
    assert response.status_code == 204

    # Verify it's gone
    response = requests.get(f"{API_BASE}/projects/{project_id}", headers=HEADERS)
    assert response.status_code == 404


# Optional: Final cleanup assertion
@pytest.mark.order(after="test_delete_project")
def test_final_state():
    """Ensure no projects left (optional)"""
    response = requests.get(f"{API_BASE}/projects", headers=HEADERS)
    assert response.status_code == 200
    projects = response.json()
    remaining = [p for p in projects if p.get("_id", {}) in created_projects]
    assert len(remaining) == 0, "Some projects were not cleaned up"