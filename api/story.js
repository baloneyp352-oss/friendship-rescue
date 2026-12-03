// Serves the story from lib/story.json (edit that file to change scenes).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const story = require("../lib/story.json");

export default function handler(req, res) {
  res.setHeader("Cache-Control", "public, max-age=60");
  res.status(200).json(story);
}
