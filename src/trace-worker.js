import ImageTracer from 'imagetracerjs';
self.onmessage = ({ data }) => {
  try {
    const svg = ImageTracer.imagedataToSVG(data.image, { numberofcolors: data.colors, colorsampling: 2, colorquantcycles: 3, ltres: 1, qtres: 1, pathomit: 8, roundcoords: 2, scale: 1, viewbox: true, desc: false });
    self.postMessage({ svg });
  } catch (e) { self.postMessage({ error: e.message }); }
};
