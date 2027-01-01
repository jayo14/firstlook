export type Question = { question: string; answer: string };

export const QUESTIONS: Question[] = [
  {
    question: "Does FirstLook message businesses for me?",
    answer:
      "No. It opens WhatsApp, Instagram or your email with the message written, and you press send. There is no bulk sending and no bot, so your number is not put at risk by one.",
  },
  {
    question: "Where do the businesses come from?",
    answer:
      "From Overture Maps, an open dataset that companies like Meta and Microsoft contribute to. Listings can be out of date, so FirstLook opens the websites they name and looks for ones they miss.",
  },
  {
    question: "Are the Google ratings real?",
    answer:
      "Yes. They are read from Google Maps with your own Serper key, and shown with the day they were read. If Google has no matching listing, FirstLook shows no rating. It never estimates one.",
  },
  {
    question: "Could it still miss a website?",
    answer:
      "Yes, sometimes. Without a Serper key it cannot search Google, so it asks you to confirm before you write. With a key, it searches the name and the phone number. Serper gives new accounts some free searches.",
  },
  {
    question: "Do I have to pay for AI?",
    answer:
      "No. AI is optional, and only helps with the words. You connect your own key from Groq, Gemini, OpenRouter, NVIDIA, Token Harbor or OpenAI. Some of them have free models. If one reaches its limit, the next one you connected takes over.",
  },
  {
    question: "Where are my keys kept?",
    answer:
      "On our server, encrypted. After you save a key, the page shows only its last four characters, and you can remove it at any time.",
  },
  {
    question: "Will a preview show up on Google?",
    answer:
      "Not while it is a concept. The page asks search engines not to list it. That changes only when the business has paid its deposit and you hand the site over.",
  },
  {
    question: "What if I do not know a detail?",
    answer:
      "Leave it empty and the page leaves it out. FirstLook does not fill gaps with invented prices, reviews or ratings.",
  },
  {
    question: "Can I use my own domain?",
    answer:
      "Not inside FirstLook yet. A preview has an address on this site, and you connect the client's own domain by hand after the deposit.",
  },
];
