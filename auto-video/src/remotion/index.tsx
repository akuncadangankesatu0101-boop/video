import React from "react";
import { Composition, registerRoot, staticFile } from "remotion";
import { beatsToFrame, type RenderData } from "../skrip";
import { Video } from "./Video";

const Root: React.FC = () => (
  <Composition
    id="Penemuan" component={Video} width={1920} height={1080} fps={24} durationInFrames={7200}
    defaultProps={{ data: null as unknown as RenderData }}
    calculateMetadata={async () => {
      const data = (await (await fetch(staticFile("data.json"))).json()) as RenderData;
      const { bpm, fps, beats, w, h } = data.script.metadata;
      return { props: { data }, durationInFrames: beatsToFrame(beats, bpm, fps), fps, width: w, height: h };
    }}
  />
);
registerRoot(Root);
