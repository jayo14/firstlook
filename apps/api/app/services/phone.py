import phonenumbers
from phonenumbers import NumberParseException, PhoneNumberType

_MOBILE_TYPES = {PhoneNumberType.MOBILE, PhoneNumberType.FIXED_LINE_OR_MOBILE}


def normalise_phone(raw: str) -> str:
    """Return the number as WhatsApp links need it: country code and digits, no plus sign.

    Numbers without a country code are read as Nigerian. Raises ValueError with
    a message for the person when the number cannot receive WhatsApp messages.
    """
    value = raw.strip()
    if value.startswith("234"):
        value = f"+{value}"
    try:
        number = phonenumbers.parse(value, "NG")
    except NumberParseException as exc:
        raise ValueError("Enter a phone number, like 0803 000 0000.") from exc
    if not phonenumbers.is_valid_number(number):
        raise ValueError("This number is not valid. A Nigerian mobile number has 11 digits.")
    if phonenumbers.number_type(number) not in _MOBILE_TYPES:
        raise ValueError("This looks like a landline. WhatsApp needs a mobile number.")
    return phonenumbers.format_number(number, phonenumbers.PhoneNumberFormat.E164).removeprefix("+")
