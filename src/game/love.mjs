// The lid, impact cue, share frame and reaction use one local clock.
export const LOVE=6;
export const loveTime=Object.freeze({open:.34,launch:.49,hit:.72,photo:.81,release:1.04,fall:1.50,end:3.62});
export const isKnockout=plan=>plan?.kit===LOVE;
