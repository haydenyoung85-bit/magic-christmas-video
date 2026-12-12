// Demo examples shown on the home page ("See what you get"). Files live in /public/examples
// (see README "Swapping the demo examples"). `poster` is the frame shown before the video plays.
export interface Example {
  title: string;
  photo: string;
  video: string;
  poster?: string;
}

export const examples: Example[] = [
  { title: "For your sweetheart", photo: "/examples/example-4-photo.jpg", video: "/examples/example-4.mp4", poster: "/examples/example-4-poster.jpg" },
  { title: "Your dog's Christmas movie", photo: "/examples/example-5-photo.jpg", video: "/examples/example-5.mp4", poster: "/examples/example-5-poster.jpg" },
  { title: "The whole family", photo: "/examples/example-2-photo.jpg", video: "/examples/example-2.mp4", poster: "/examples/example-2-poster.jpg" },
  { title: "A little Christmas wish", photo: "/examples/example-3-photo.jpg", video: "/examples/example-3.mp4", poster: "/examples/example-3-poster.jpg" },
  { title: "Merry Christmas, Grandma!", photo: "/examples/example-1-photo.jpg", video: "/examples/example-1.mp4", poster: "/examples/example-1-poster.jpg" },
];

/** Spanish /es versions: same Pixar scenes with "Feliz Navidad, {name}!" burned in (titles are localized in HomeContent). */
export const examplesEs: Example[] = [
  { title: "Para tu pareja", photo: "/examples/example-4-photo.jpg", video: "/examples/example-4-es.mp4", poster: "/examples/example-4-es-poster.jpg" },
  { title: "La película de Navidad de tu perro", photo: "/examples/example-5-photo.jpg", video: "/examples/example-5-es.mp4", poster: "/examples/example-5-es-poster.jpg" },
  { title: "Toda la familia", photo: "/examples/example-2-photo.jpg", video: "/examples/example-2-es.mp4", poster: "/examples/example-2-es-poster.jpg" },
  { title: "Un pequeño deseo de Navidad", photo: "/examples/example-3-photo.jpg", video: "/examples/example-3-es.mp4", poster: "/examples/example-3-es-poster.jpg" },
  { title: "¡Feliz Navidad, abuela!", photo: "/examples/example-1-photo.jpg", video: "/examples/example-1-es.mp4", poster: "/examples/example-1-es-poster.jpg" },
];
