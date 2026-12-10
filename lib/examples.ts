// Demo examples shown on the home page. Replace the files in /public/examples
// (see README "Swapping the demo examples"). `poster` is shown until/unless the video plays.
export interface Example {
  title: string;
  photo: string;
  video: string;
  poster?: string;
}

export const examples: Example[] = [
  { title: "Grandma waves hello", photo: "/examples/example-1-photo.svg", video: "/examples/example-1.mp4", poster: "/examples/example-1-video.svg" },
  { title: "The whole family", photo: "/examples/example-2-photo.svg", video: "/examples/example-2.mp4", poster: "/examples/example-2-video.svg" },
  { title: "A little Christmas wish", photo: "/examples/example-3-photo.svg", video: "/examples/example-3.mp4", poster: "/examples/example-3-video.svg" },
];
