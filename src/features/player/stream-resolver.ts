export type StreamResolveResult = {
  type: "hls" | "mp4";
  token: string;
  host?: string;
  expiresAt?: number;
};
