from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers import customer, auth, users, loan, capital, dashboard, settings, payment, rokad_mel, reports
from app.models import user, customer as customer_model, loan as loan_model, capital as capital_model, settings as settings_model, payment as payment_model, rokad_mel as rokad_mel_model, audit_log as audit_log_model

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

from app.middleware.request_context import RequestContextMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
import traceback

@app.exception_handler(IntegrityError)
async def integrity_error_handler(request, exc: IntegrityError):
    return JSONResponse(
        status_code=409,
        content={"success": False, "message": "Database conflict: The record already exists or violates a constraint.", "detail": str(exc)}
    )

@app.exception_handler(Exception)
async def global_exception_handler(request, exc: Exception):
    print(f"Unhandled exception: {exc}")
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": "An internal server error occurred.", "detail": str(exc)}
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RequestContextMiddleware)

# Include Routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(customer.router)
app.include_router(loan.router)
app.include_router(payment.router)
app.include_router(capital.router)
app.include_router(rokad_mel.router)
app.include_router(dashboard.router)
app.include_router(settings.router)
from app.routers import audit_logs
app.include_router(audit_logs.router)
app.include_router(reports.router)

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Harsiddha Finance API is running"}
