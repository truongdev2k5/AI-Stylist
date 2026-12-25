export type RigSpec={top:[number,number];pit:[number,number];hemX:number;cuff:[number,number];cuffEdge?:[[number,number],[number,number]];repairInteriorAlpha?:boolean;endY:number;style:'long'|'short'};
// Source-space annotations for the supplied catalog, mirrored around its center.
// They describe the existing cloth only; no image pixels are generated or removed.
export const catalogRigs:Record<string,RigSpec>={
 '01':{top:[.20,.055],pit:[.22,.42],hemX:.18,cuff:[.075,.985],endY:1,style:'long'},
 '07':{top:[.21,.10],pit:[.25,.46],hemX:.14,cuff:[.14,.53],repairInteriorAlpha:true,endY:.59,style:'short'},
 '11':{top:[.22,.12],pit:[.20,.42],hemX:.18,cuff:[.075,.985],endY:1,style:'long'},
 '17':{top:[.18,.105],pit:[.18,.43],hemX:.18,cuff:[.065,.36],endY:.44,style:'short'},
 '15':{top:[.15,.08],pit:[.19,.36],hemX:.13,cuff:[.065,.96],endY:1,style:'long'},
 '26':{top:[.20,.14],pit:[.23,.42],hemX:.18,cuff:[.09,.985],endY:1,style:'long'},
 '27':{top:[.23,.07],pit:[.20,.40],hemX:.18,cuff:[.065,.96],endY:1,style:'long'},
 '28':{top:[.20,.115],pit:[.22,.43],hemX:.19,cuff:[.075,.985],endY:1,style:'long'},
 '31':{top:[.285,.09],pit:[.31,.37],hemX:.16,cuff:[.065,.985],endY:1,style:'long'},

 '41':{top:[.21,.08],pit:[.21,.43],hemX:.20,cuff:[.10,.37],endY:.49,style:'short'},
 '42':{top:[.22,.08],pit:[.21,.44],hemX:.20,cuff:[.10,.39],endY:.51,style:'short'},
 '43':{top:[.20,.09],pit:[.20,.42],hemX:.20,cuff:[.10,.39],endY:.50,style:'short'},
 '44':{top:[.21,.10],pit:[.20,.51],hemX:.20,cuff:[.10,.48],endY:.58,style:'short'},
 '45':{top:[.19,.08],pit:[.19,.44],hemX:.20,cuff:[.10,.43],endY:.54,style:'short'},
 '46':{top:[.28,.14],pit:[.30,.36],hemX:.27,cuff:[.075,.95],endY:1,style:'long'},
 '47':{top:[.28,.14],pit:[.30,.36],hemX:.27,cuff:[.075,.95],endY:1,style:'long'},
 '48':{top:[.28,.14],pit:[.30,.36],hemX:.27,cuff:[.075,.95],endY:1,style:'long'},
 '49':{top:[.22,.09],pit:[.28,.30],hemX:.22,cuff:[.075,.565],endY:.61,style:'long'},
 '50':{top:[.22,.09],pit:[.28,.30],hemX:.22,cuff:[.075,.565],endY:.61,style:'long'},
 '51':{top:[.22,.08],pit:[.27,.30],hemX:.22,cuff:[.075,.53],endY:.57,style:'long'},
 '52':{top:[.30,.055],pit:[.31,.29],hemX:.22,cuff:[.10,.515],cuffEdge:[[.006,.48],[.17,.555]],endY:.59,style:'long'},
 '53':{top:[.23,.08],pit:[.28,.32],hemX:.22,cuff:[.075,.56],endY:.6,style:'long'},
 '54':{top:[.28,.045],pit:[.29,.30],hemX:.22,cuff:[.075,.53],cuffEdge:[[.006,.49],[.17,.545]],endY:.57,style:'long'},
 '55':{top:[.30,.055],pit:[.31,.33],hemX:.22,cuff:[.10,.54],cuffEdge:[[.008,.48],[.19,.605]],endY:.63,style:'long'},
};
