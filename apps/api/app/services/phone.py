import phonenumbers
from phonenumbers import NumberParseException, PhoneNumberType

_MOBILE_TYPES = {PhoneNumberType.MOBILE, PhoneNumberType.FIXED_LINE_OR_MOBILE}


def normalise_phone(raw: str, country: str = "NG") -> str:
    """Return the number as WhatsApp links need it: country code and digits, no plus sign.

    Numbers without a country code are read as numbers of the given country. Raises
    ValueError with a message for the person when the number cannot be on WhatsApp.
    """
    value = raw.strip()
    code = str(phonenumbers.country_code_for_region(country))
    if value.startswith(code) and len(value) > 10:
        value = f"+{value}"
    try:
        number = phonenumbers.parse(value, country)
    except NumberParseException as exc:
        raise ValueError("Enter a phone number, with its country code if it is from another country.") from exc
    if not phonenumbers.is_valid_number(number):
        hint = " A Nigerian mobile number has 11 digits." if country == "NG" else ""
        raise ValueError(f"This number is not valid.{hint}")
    if phonenumbers.number_type(number) not in _MOBILE_TYPES:
        raise ValueError("This looks like a landline. WhatsApp needs a mobile number.")
    return phonenumbers.format_number(number, phonenumbers.PhoneNumberFormat.E164).removeprefix("+")


def read_phone(raw: str, country: str) -> tuple[str, bool] | None:
    """Read a number from open data. Returns it without the plus sign, and whether it can be a mobile."""
    try:
        number = phonenumbers.parse(raw, country)
    except NumberParseException:
        return None
    if not phonenumbers.is_valid_number(number):
        return None
    is_mobile = phonenumbers.number_type(number) in _MOBILE_TYPES
    return phonenumbers.format_number(number, phonenumbers.PhoneNumberFormat.E164).removeprefix("+"), is_mobile


def display_phone(digits: str, country: str) -> str:
    """Write a stored number the way people dial it: local in their own country, else with its country code."""
    number = phonenumbers.parse(f"+{digits}")
    is_local = number.country_code == phonenumbers.country_code_for_region(country)
    style = phonenumbers.PhoneNumberFormat.NATIONAL if is_local else phonenumbers.PhoneNumberFormat.INTERNATIONAL
    # Without its plus sign, which a spreadsheet would read as the start of a formula.
    return phonenumbers.format_number(number, style).removeprefix("+")
