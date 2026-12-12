export const TYPES={
 sprinter:{label:'徒歩スプリンター',dur:6.6,grab:2.55,look:[1.6,2.35],car:false},
 car_team:{label:'車で逃げるチーム',dur:8.5,grab:2.75,look:[6.55,7.06],car:true},
 cautious:{label:'慎重派',dur:8.15,grab:2.5,look:[2.75,4.25],car:false},
 scooter:{label:'キックボード',dur:9.1,grab:4.1,look:[4.35,5.2],car:false},
 motorbike:{label:'バイク',dur:8.63,grab:4.1,look:[4.35,5.2],car:false},
 impostor:{label:'観察役',dur:7.15,grab:3.15,look:[1.5,2.3],car:false},
 scout:{label:'警戒役',dur:6.3,grab:2.4,look:[2.7,3.35],car:false},
 boss:{label:'バンのグループ',dur:9.6,grab:3,look:[7.4,7.98],car:true}
};
export const isRider=id=>id==='scooter'||id==='motorbike';
