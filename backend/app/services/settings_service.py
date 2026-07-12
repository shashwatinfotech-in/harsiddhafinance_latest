from sqlalchemy.orm import Session
from app.models.settings import Setting
from typing import Dict
from decimal import Decimal, InvalidOperation

DEFAULTS = {
    "COMPANY_NAME": "Harsiddha Finance",
    "DEFAULT_INTEREST_RATE": "15",
    "DEFAULT_FY": "ALL",
    "LANGUAGE": "EN",
    "FY_PREFIX": "HF",
    "DEFAULT_LOAN_STATUS": "ACTIVE"
}

def get_settings(db: Session) -> Dict[str, str]:
    db_settings = db.query(Setting).all()
    settings_dict = {s.setting_key: s.setting_value for s in db_settings}
    
    missing_seeded = False
    for key, val in DEFAULTS.items():
        if key not in settings_dict:
            new_setting = Setting(setting_key=key, setting_value=val)
            db.add(new_setting)
            settings_dict[key] = val
            missing_seeded = True
            
    if missing_seeded:
        db.commit()
        
    return settings_dict

def update_settings(db: Session, settings: Dict[str, str]) -> Dict[str, str]:
    old_values = {}
    new_values = {}
    for key, val in settings.items():
        if val is None:
            continue
            
        if key == "DEFAULT_INTEREST_RATE":
            try:
                rate = Decimal(val.strip())
                if rate < 0:
                    raise ValueError("DEFAULT_INTEREST_RATE cannot be negative")
                val = str(rate)
            except (InvalidOperation, ValueError):
                raise ValueError("DEFAULT_INTEREST_RATE must be a valid decimal number")
                
        db_setting = db.query(Setting).filter(Setting.setting_key == key).first()
        if db_setting:
            old_values[key] = db_setting.setting_value
            db_setting.setting_value = val
        else:
            old_values[key] = None
            db_setting = Setting(setting_key=key, setting_value=val)
            db.add(db_setting)
            
        new_values[key] = val
            
    from app.services.audit_log_service import AuditLogService
    AuditLogService.log(
        db=db,
        user_id=None,
        username=None,
        role=None,
        module="Settings",
        entity_type="System",
        entity_id=None,
        action="SETTING_UPDATED",
        event_type="INFO",
        description="System settings updated",
        old_values=old_values,
        new_values=new_values
    )
    
    db.commit()
    
    return get_settings(db)
