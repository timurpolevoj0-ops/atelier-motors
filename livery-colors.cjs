function composeLivery(source, destination, tint) {
  for (let i = 0; i < source.length; i += 4) {
    const high = Math.max(source[i], source[i+1], source[i+2]);
    const low = Math.min(source[i], source[i+1], source[i+2]);
    // Neutral atlas swatches represent the body paint. Preserve colored stripes.
    const colored = high - low > 35 && high > 90, opacity = source[i+3] / 255;
    for (let channel = 0; channel < 3; channel++) {
      const decal = colored ? source[i+channel] : tint[channel];
      destination[i+channel] = tint[channel] * (1-opacity) + decal * opacity;
    }
    destination[i+3] = 255;
  }
}
module.exports = { composeLivery };
