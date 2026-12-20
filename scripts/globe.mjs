import {feature} from 'topojson-client'
import {geoOrthographic,geoPath} from 'd3-geo'
import land from 'world-atlas/land-110m.json' with {type:'json'}
const p=geoOrthographic().rotate([-39,-28]).translate([0,0]).scale(220)
export const earth=geoPath(p).digits(1)(feature(land,land.objects.land))
export const cities=[[13,52],[37,55],[55,25],[-1,51],[77,28],[104,1],[121,31],[36,-1],[3,6],[24,-28],[29,41],[67,51],[89,23],[-7,33],[60,56]].map(p)
