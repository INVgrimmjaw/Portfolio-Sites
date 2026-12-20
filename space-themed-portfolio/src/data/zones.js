// Regions of space named by the distance gauge (km from Earth). Only the space site uses
// these, so they live here and not in the shared content/ folder.

export const zones = [
  {
    from: -Infinity, to: 2000, name: 'Low Earth orbit', sci: 'LEO', range: '160 to 2,000 km',
    fact: 'The International Space Station circles here, about 400 km up, once every 92 minutes.',
  },
  {
    from: 2000, to: 100000, name: 'High Earth orbit', sci: 'MEO to GEO', range: '2,000 to 100,000 km',
    fact: 'GPS satellites orbit at 20,200 km. At 35,786 km a satellite keeps pace with Earth\u2019s spin and seems to hang still in the sky.',
  },
  {
    from: 100000, to: 1.5e6, name: 'Cislunar space', sci: 'Earth and Moon', range: '100,000 to 1.5 million km',
    fact: 'The Moon orbits 384,400 km away. Its light takes 1.3 seconds to reach us.',
  },
  {
    from: 1.5e6, to: 7.5e8, name: 'Interplanetary space', sci: 'inner solar system', range: '1.5 to 750 million km',
    fact: 'The James Webb Space Telescope works 1.5 million km out, at the Sun\u2013Earth L2 point. Beyond it lie Mars and the asteroid belt.',
  },
  {
    from: 7.5e8, to: 1.8e10, name: 'Outer solar system', sci: 'the giant planets', range: '750 million to 18 billion km',
    fact: 'Jupiter, Saturn, Uranus and Neptune. Sunlight takes more than four hours to reach Neptune.',
  },
  {
    from: 1.8e10, to: Infinity, name: 'Interstellar space', sci: 'beyond the heliopause', range: 'past 18 billion km',
    fact: 'Where the solar wind gives way to the gas between the stars. Only Voyager 1 and Voyager 2 have crossed into it.',
  },
];
