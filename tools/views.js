// Fixed views for tools/shots.cjs (loaded with dynamic import). `size` defaults to 480x270;
// `hero` is an optional larger size rendered with --hero and not compared with a baseline.
// The paperwork kit and the render engine demo for now.
export default [
  { name: 'kit-small', path: '/ui/kit.html', hero: [1440, 900] },
  { name: 'kit-portrait', path: '/ui/kit.html', size: [390, 844] },
  { name: 'kit-landscape', path: '/ui/kit.html', size: [844, 390] },
  { name: 'engine-demo', path: '/render/demo.html', hero: [1280, 720] },
  { name: 'app-small', path: '/index.html', hero: [1280, 720] },
  { name: 'kit-desktop', path: '/ui/kit.html', size: [1440, 900] },
];
