from sqlalchemy import text
from app.database import engine

def migrate():
    print("Starting audit_logs migration...")
    
    # Columns to change to TEXT
    columns_to_text = [
        "description",
        "remarks",
        "user_agent",
        "endpoint",
        "request_method",
        "action",
        "event_type",
        "business_identifier",
        "username",
        "module",
        "entity_type",
        "entity_id",
        "request_id"
    ]
    
    with engine.begin() as conn:
        for col in columns_to_text:
            try:
                print(f"Altering column {col} to TEXT...")
                conn.execute(text(f"ALTER TABLE audit_logs ALTER COLUMN {col} TYPE TEXT"))
            except Exception as e:
                print(f"Failed to alter {col}: {e}")
                
    print("Migration complete!")

if __name__ == "__main__":
    migrate()
