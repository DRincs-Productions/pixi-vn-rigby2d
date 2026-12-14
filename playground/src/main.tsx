import { Container, Game, canvas } from "@drincs/pixi-vn";
import { Assets } from "@drincs/pixi-vn/pixi.js";
import { createRoot } from "react-dom/client";
import App from "./App";
import { manifest } from "./manifest";

// Canvas setup with PIXI
const body = document.body;
if (!body) {
  throw new Error("body element not found");
}

Game.init(body, { width: 1080, height: 1000 }).then(() => {
  for (const { name, assets } of manifest.bundles) Assets.addBundle(name, assets);

  // Pixi.JS UI Layer
  canvas.layers.add("ui", new Container());

  // React setup with ReactDOM
  const root = document.getElementById("root");
  if (!root) {
    throw new Error("root element not found");
  }

  const htmlLayout = canvas.htmlLayers.add("ui", root);
  if (!htmlLayout) {
    throw new Error("htmlLayout not found");
  }
  const reactRoot = createRoot(htmlLayout);

  reactRoot.render(<App />);
});
