// Fictional recordings composed for the prototype. Years and credits are demo metadata.
const entries = [
  ['Monsoon Letters', 'City of Umbrellas', 'Mira Sen, Dev Rao', 'Bollywood', 2004],
  ['Chasing the Sun', 'The Long Road Home', 'Aarav Mehta', 'Bollywood', 2008],
  ['Raat Ki Raah', 'Midnight Express', 'Mira Sen, Kabir Das', 'Bollywood', 2011],
  ['Dil Ka Safar', 'The Last Train', 'Ishaan Verma, Naina Roy', 'Bollywood', 2013],
  ['Shehar Ki Roshni', 'City Lights Again', 'Dev Rao', 'Bollywood', 2015],
  ['Khwaabon Ka Rang', 'Paper Moons', 'Naina Roy, Kabir Das', 'Bollywood', 2017],
  ['Phir Se Subah', 'A New Tomorrow', 'Aarav Mehta, Mira Sen', 'Bollywood', 2019],
  ['Satrangi Raaste', 'Seven Roads', 'Ishaan Verma', 'Bollywood', 2022],
  ['After the Rain', 'The Quiet Storm', 'June Hart', 'Hollywood', 1998],
  ['Silver Skyline', 'Last Flight West', 'The Northlights', 'Hollywood', 2003],
  ['Falling Through Stars', 'Beyond the Blue', 'June Hart, Theo Lane', 'Hollywood', 2007],
  ['Runway Lights', 'Night Crossing', 'Theo Lane', 'Hollywood', 2010],
  ['Golden Hour', 'Summer in Reverse', 'Lena Vale', 'Hollywood', 2012],
  ['Wild Hearts', 'Wild Hearts', 'The Northlights, Lena Vale', 'Hollywood', 2015],
  ['Ocean of Glass', 'Deep Blue', 'June Hart', 'Hollywood', 2018],
  ['Hold the Horizon', 'Far From Home', 'Theo Lane, Lena Vale', 'Hollywood', 2020],
  ['Electric Dreams', 'Neon Skies', 'The Northlights', 'Hollywood', 2024],
  ['Morning Raga', 'First Light', 'Kabir Das', 'Bollywood', 1996],
  ['Velvet Moon', 'Moonlit Avenue', 'Sofia Reed', 'Global', 2005],
  ['Mirage City', 'Mirage', 'Sofia Reed, Eli Park', 'Global', 2012],
  ['Seaside Echoes', 'Blue Coast', 'Eli Park', 'Global', 2016],
  ['Midnight Bloom', 'Bloom', 'Sofia Reed', 'Global', 2021],
];

export const demoTracks = entries.map(([title, movie, artists, category, year], index) => ({
  id: `demo-${index}`, title, movie, artists: artists.split(', '), category, year,
  duration: 72 + index % 5 * 24, seed: index + 1, demo: true,
}));
