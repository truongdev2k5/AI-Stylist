// Limit inference work to a fraction of the available frame time.
export class FrameCadence {
  private cost=0;
  private interval=1000/30;
  private lastAdjust=-Infinity;
  reset(){this.cost=0;this.interval=1000/30;this.lastAdjust=-Infinity;}
  get periodMs(){return this.interval;}
  get targetFps(){return Math.round(100000/this.interval)/100;}
  ready(now:number,last:number){return now-last>=this.interval-1;}
  observe(costMs:number,now:number){
    if(!Number.isFinite(costMs)||costMs<0)return;
    this.cost=this.cost?this.cost*.85+costMs*.15:costMs;
    if(now-this.lastAdjust<1000)return;
    const desired=Math.max(1000/30,Math.min(100,this.cost/.60));
    // Slow recovery prevents rapid changes in inference frequency.
    this.interval=desired>this.interval?desired:Math.max(desired,this.interval*.88);
    this.lastAdjust=now;
  }
}
