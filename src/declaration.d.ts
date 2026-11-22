interface Window {
  webkitAudioContext: typeof AudioContext
}

declare module "*.module.css" {
  const classes: { [key: string]: string }
  export = classes
}
