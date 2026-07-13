def get_customer_full_name(customer) -> str:
    if not customer:
        return ""
    first_name = getattr(customer, 'first_name', None)
    last_name = getattr(customer, 'last_name', None)
    return " ".join(
        part for part in [first_name, last_name] if part
    ).strip()
