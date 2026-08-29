"""Seed PropPilot OS with realistic operating data."""

from models import seed_demo_data


if __name__ == "__main__":
    org_id = seed_demo_data()
    print(f"Seeded PropPilot OS demo data for organization #{org_id}.")
