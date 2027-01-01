import type { StaticImageData } from "next/image";

import carPhoto from "@/assets/photos/car.webp";
import classroomPhoto from "@/assets/photos/classroom.webp";
import hallPhoto from "@/assets/photos/event-hall.webp";
import type { PreviewPageProps, PreviewPhoto } from "@/components/preview/preview-page";
import type { Niche } from "@/lib/types";

/** Invented businesses, shown only on the landing page and labelled there as examples. */

function photo(image: StaticImageData): PreviewPhoto {
  return { src: image.src, width: image.width, height: image.height };
}

const blank = { capacity: "", hours: "", address: "", map_url: null, items: [], features: [] };

export type ExampleNiche = Extract<Niche, "event_centre" | "car_property" | "school">;

export const EXAMPLES: Record<ExampleNiche, PreviewPageProps> = {
  school: {
    template: "school",
    businessName: "Adunni Heights School",
    area: "Ikeja",
    phone: "",
    isConcept: true,
    photos: [photo(classroomPhoto)],
    content: {
      ...blank,
      headline: "See the school before you choose",
      subheadline: "Ask about admission and fees on WhatsApp, or book a visit.",
      about: "Adunni Heights School teaches nursery to senior secondary in Ikeja.",
      features: ["Nursery, primary and secondary", "School bus", "After-school lessons"],
      accent: "forest",
    },
  },
  event_centre: {
    template: "event_centre",
    businessName: "Adeola Hall",
    area: "Ikorodu",
    phone: "",
    isConcept: true,
    photos: [photo(hallPhoto)],
    content: {
      ...blank,
      headline: "Say yes in Ikorodu",
      subheadline: "Send your date and we will tell you if the hall is free.",
      about: "Adeola Hall hosts weddings, birthdays and company events in Ikorodu.",
      features: ["Changing room", "Standby generator", "Parking inside the compound"],
      capacity: "300 guests",
      accent: "plum",
    },
  },
  car_property: {
    template: "car_property",
    businessName: "Mainland Autos",
    area: "Ikeja",
    phone: "",
    isConcept: true,
    photos: [photo(carPhoto)],
    content: {
      ...blank,
      headline: "See the car before you pay",
      subheadline: "Tell us what you want and book an inspection in Ikeja.",
      about: "Mainland Autos sells used cars from its yard in Ikeja.",
      items: [{ name: "Silver SUV", detail: "Ask for photos and papers", price: "", is_sample: true }],
      accent: "ink",
    },
  },
};
