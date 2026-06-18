from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers import customer, auth, users, loan, capital, dashboard, settings
from app.models import user, customer as customer_model, loan as loan_model, capital as capital_model, settings as settings_model

# Create all database tables based on SQLAlchemy models
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Harsiddha Finance API",
    description="Backend API for Harsiddha Finance Portal",
    version="1.0.0"
)

# Configure CORS
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "*" # Can be restricted later
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(customer.router)
app.include_router(loan.router)
app.include_router(capital.router)
app.include_router(dashboard.router)
app.include_router(settings.router)

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Harsiddha Finance API is running"}
