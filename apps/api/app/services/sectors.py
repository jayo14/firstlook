"""The sectors FirstLook prepares cold calls for. One sale is worth a lot to each of them.

A sector is narrower than a lead's type (`Niche`), and it decides the type. It sets the words of a new preview,
what the person says on a call, and the sections of the page (`apps/web/src/lib/sectors.ts`).
"""

from dataclasses import dataclass
from typing import Literal

from app.models import Niche, Sector


@dataclass(frozen=True)
class SectorInfo:
    label: str
    # Reads after "is", as in "Royal Hall is an event centre in Ikeja".
    noun: str
    niche: Niche
    # What people type in a file for this sector, besides its own name.
    words: frozenset[str]
    headline: str
    line: str
    # How a visitor starts the chat on WhatsApp. It says what they want, and nothing about the business.
    message: str
    # Usual services, shown as marked examples until the real ones are typed in.
    examples: tuple[str, ...]
    # The colour a new page starts with. The person can pick another.
    accent: Literal["rust", "forest", "ink", "plum"] = "rust"


SECTORS: dict[Sector, SectorInfo] = {
    Sector.CONSTRUCTION: SectorInfo(
        "Construction", "a construction company", Niche.CONTRACTOR,
        frozenset({"builder", "builders", "contractor", "building", "civil engineering", "architect"}),
        "Start your building project in {area}", "Tell us about the site and the work, and ask for a quote.",
        "I would like a quote for a building project.",
        ("New buildings", "Renovation", "Civil works", "Project supervision"),
    ),
    Sector.QUARRY: SectorInfo(
        "Quarry and mining", "a quarry and mining company", Niche.CONTRACTOR,
        frozenset({"quarries", "mining", "mine", "aggregates", "granite", "quarry mining", "quarry mining aggregates",
                   "quarry and aggregates"}),
        "Stone and aggregates from {area}", "Send the size, the tonnage and the site, and ask for a quote.",
        "I would like a quote for aggregates. Size, tonnage and site:",
        ("Granite, by size", "Stone dust", "Sharp sand", "Delivery to site"),
        "ink",
    ),
    Sector.LAW_FIRM: SectorInfo(
        "Law firm", "a law firm", Niche.PROFESSIONAL,
        frozenset({"law", "law firms", "lawyer", "lawyers", "legal", "attorney", "chambers"}),
        "Speak to a lawyer in {area}", "Tell us what you need help with, and book a consultation.",
        "I would like to book a consultation.",
        ("Company and commercial", "Property and land", "Family matters", "Disputes"),
        "ink",
    ),
    Sector.REAL_ESTATE: SectorInfo(
        "Real estate", "a real estate company", Niche.CAR_PROPERTY,
        frozenset({"property", "properties", "realtor", "estate agent", "real estate agent", "developer"}),
        "Find your next property in {area}", "Ask what is available, and book an inspection.",
        "I would like to book an inspection. I am looking for:",
        ("Homes for sale", "Homes to rent", "Land", "Property management"),
        "forest",
    ),
    Sector.LOGISTICS: SectorInfo(
        "Logistics and haulage", "a logistics company", Niche.LOGISTICS,
        frozenset({"haulage", "cargo", "courier", "shipping", "freight", "trucking", "logistics and haulage",
                   "logistics haulage", "logistics and cargo"}),
        "Move it from {area}", "Tell us what it is and where it goes, and ask for a quote.",
        "I would like a quote. Pickup, destination and load:",
        ("Haulage", "Door-to-door delivery", "Warehousing", "Customs clearing"),
    ),
    Sector.CLINIC: SectorInfo(
        "Clinic and dental", "a clinic", Niche.CLINIC_SPA,
        frozenset({"clinics", "dental", "dentist", "dental clinic", "hospital", "hospitals", "medical centre",
                   "clinics dental", "clinics and dental"}),
        "Book your visit in {area}", "Ask a question, or choose a day and book a visit.",
        "I would like to book a visit. The day that suits me:",
        ("Consultations", "Check-ups", "Dental care", "Laboratory tests"),
        "forest",
    ),
    Sector.PRIVATE_SCHOOL: SectorInfo(
        "Private school", "a private school", Niche.SCHOOL,
        frozenset({"private schools", "school", "schools", "nursery", "primary school", "secondary school",
                   "college", "academy"}),
        "See the school in {area}", "Ask about admission and fees, or book a visit.",
        "I would like to visit the school and ask about admission.",
        ("Nursery", "Primary", "Secondary", "After-school lessons"),
        "plum",
    ),
    Sector.EVENT_CENTRE: SectorInfo(
        "Event centre", "an event centre", Niche.EVENT_CENTRE,
        frozenset({"event", "events", "event centres", "event center", "event hall", "hall"}),
        "Plan your next event in {area}", "Send your date and ask if it is free.",
        "I would like to know if the hall is free on this date:",
        ("Weddings", "Birthdays", "Conferences", "Company events"),
        "plum",
    ),
    Sector.HOTEL_SHORTLET: SectorInfo(
        "Hotel and short-let", "a place to stay", Niche.HOTEL_SHORTLET,
        frozenset({"hotel", "hotels", "shortlet", "short let", "short-let", "short-lets", "shortlets", "guest house",
                   "lodge", "hotels short-lets", "hotels and short-lets", "hotel shortlet", "apartment"}),
        "Stay in {area}", "Send your dates and ask what is free.",
        "I would like to book a room. My dates:",
        ("Rooms", "Short-let apartments", "Airport pickup", "Meeting room"),
        "forest",
    ),
    Sector.AUTO: SectorInfo(
        "Auto dealer and workshop", "an auto company", Niche.CAR_PROPERTY,
        frozenset({"car", "cars", "car dealer", "car dealers", "auto dealer", "auto dealers", "workshop", "mechanic",
                   "auto workshop", "auto dealers workshops", "auto repair", "automobile"}),
        "Talk to us about your car in {area}", "Tell us the car and what you need, and book a time.",
        "I would like to book a time. The car and what I need:",
        ("Cars for sale", "Inspection before you buy", "Servicing", "Repairs"),
        "ink",
    ),
    Sector.SOLAR: SectorInfo(
        "Solar and energy", "a solar and energy company", Niche.CONTRACTOR,
        frozenset({"energy", "solar energy", "inverter", "power", "renewable energy"}),
        "Plan your power in {area}", "Tell us what you need to run, and ask for a quote.",
        "I would like a quote. What I need to power:",
        ("Solar installation", "Inverters and batteries", "Load assessment", "Maintenance"),
    ),
    Sector.MANUFACTURING: SectorInfo(
        "Manufacturing", "a manufacturing company", Niche.CONTRACTOR,
        frozenset({"manufacturer", "manufacturers", "factory", "production", "industrial", "fabrication"}),
        "Order from the maker in {area}", "Tell us the product and the quantity, and ask for a quote.",
        "I would like a quote. Product and quantity:",
        ("Bulk orders", "Custom production", "Packaging", "Supply to distributors"),
        "ink",
    ),
}  # fmt: skip


def plain_words(raw: str) -> str:
    """A type as people write it in a file, without case, signs or extra spaces."""
    text = raw.lower().replace("&", " and ")
    for sign in "_/,":
        text = text.replace(sign, " ")
    return " ".join(text.split())


def parse_sector(raw: str) -> Sector | None:
    words = plain_words(raw)
    return next(
        (
            sector
            for sector, info in SECTORS.items()
            if words in {plain_words(sector.value), plain_words(info.label), *info.words}
        ),
        None,
    )
