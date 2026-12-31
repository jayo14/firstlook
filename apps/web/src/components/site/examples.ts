import type { StaticImageData } from "next/image";

import carPhoto from "@/assets/photos/car.webp";
import hallPhoto from "@/assets/photos/event-hall.webp";
import jollofPhoto from "@/assets/photos/jollof.webp";
import type { PreviewPageProps, PreviewPhoto } from "@/components/preview/preview-page";
import type { Niche } from "@/lib/types";

/** Invented businesses, shown only on the landing page and labelled there as examples. */

function photo(image: StaticImageData): PreviewPhoto {
  return { src: image.src, width: image.width, height: image.height };
}

const blank = { capacity: "", hours: "", address: "", map_url: null, items: [], features: [] };

export type ExampleNiche = Extract<Niche, "event_centre" | "car_property" | "salon_food">;

export const EXAMPLES: Record<ExampleNiche, PreviewPageProps> = {
  salon_food: {
    template: "salon_food",
    businessName: "Tola's Kitchen",
    area: "Yaba",
    phone: "",
    isConcept: true,
    photos: [photo(jollofPhoto)],
    content: {
      ...blank,
      headline: "Lunch in Yaba, ready when you are",
      subheadline: "Send your order on WhatsApp, then pick it up hot.",
      about: "Tola's Kitchen cooks Nigerian food in Yaba. Send a message to order for yourself or for the office.",
      items: [
        { name: "Jollof rice and plantain", detail: "", price: "", is_sample: false },
        { name: "Ofada rice and ayamase", detail: "", price: "", is_sample: false },
      ],
      hours: "Monday to Saturday",
      accent: "rust",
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
      accent: "forest",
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
