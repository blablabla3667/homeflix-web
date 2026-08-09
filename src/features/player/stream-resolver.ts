export type StreamResolveResult = {
  type: "hls" | "mp4";
  token?: string;
  url?: string;
  host?: string;
  expiresAt?: number;
};
