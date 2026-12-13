import { Composition } from 'remotion';
import { Film } from './film';
import cues from './cues.json';
const fps = 60;
export const Root = () => (
  <>
    <Composition id="AhtmlLaunch" component={Film} width={1920} height={1080} fps={fps} durationInFrames={cues.duration * fps} defaultProps={{ sq: false }} />
    <Composition id="AhtmlLaunchSquare" component={Film} width={1080} height={1080} fps={fps} durationInFrames={cues.duration * fps} defaultProps={{ sq: true }} />
  </>
);
