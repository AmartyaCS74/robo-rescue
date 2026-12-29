"""Robo Rescue: an original, reproducible tabular Q-learning simulation."""
from __future__ import annotations
import argparse, json, random, time
from pathlib import Path

BATTERY_MAX=18
LIMIT=100
ACTIONS=("North","East","South","West")
# B = evacuation base; C = charge; V = survivor; # = rubble; F = fire.
MAPS=[
    {"name":"Old Town","description":"Earthquake response in a damaged residential block.",
     "grid":["B..#...F",".#.#.#..","...C.#.V","#.##....","...F.##.",".#...C..",".###.#.V","........"]},
    {"name":"Industrial District","description":"Rescue workers from an industrial zone after an earthquake.",
     "grid":["B...#...","##..#V..","..C.F...","..##.##.","V....#..",".##..C..","..F.###.","........"]},
    {"name":"Nightfall District","description":"Night rescue in a blackout-stricken city block. Locate both SOS beacons.",
     "grid":["B...#..F",".#C.#.V.","...#....",".#...##.",".F.#.C..",".##..#..","V...#...","........"]}
]
ALPHA=.22
GAMMA=.96

class Environment:
    def __init__(self,spec):
        self.spec=spec
        self.grid=spec["grid"]; self.width=len(self.grid[0]); self.height=len(self.grid)
        self.tiles=''.join(self.grid)
        self.base=self.tiles.index("B")
        self.survivors=[i for i,c in enumerate(self.tiles) if c=="V"]
        self.charge={i for i,c in enumerate(self.tiles) if c=="C"}
        self.all_rescued=(1<<len(self.survivors))-1
        self.neighbors=[]
        for i in range(len(self.tiles)):
            y,x=divmod(i,self.width)
            self.neighbors.append(tuple(n if 0<=yy<self.height and 0<=xx<self.width and self.tiles[n]!='#' else i
                for yy,xx in ((y-1,x),(y,x+1),(y+1,x),(y,x-1)) for n in (yy*self.width+xx,)))

    def initial(self,battery=BATTERY_MAX):
        return (self.base,0,0,battery) # position, rescued bitmask, carried ID (0=none), battery

    def step(self,state,action):
        pos,mask,carry,battery=state
        nxt=self.neighbors[pos][action]
        r=-1; events=[]; battery-=1
        if nxt==pos:
            r-=6; events.append("Blocked by rubble or boundary")
        else:
            pos=nxt
            if self.tiles[pos]=="F":
                battery-=2; r-=14; events.append("Fire: extra battery and reward loss")
        if battery<=0:
            return (pos,mask,carry,0),r-65,True,"Battery depleted"
        if pos in self.charge or pos==self.base:
            if battery<=6:
                r+=3; events.append("Low battery recharged")
            elif battery<BATTERY_MAX:
                events.append("Battery recharged")
            battery=BATTERY_MAX
        if not carry and pos in self.survivors:
            idx=self.survivors.index(pos)
            if not (mask>>idx)&1:
                carry=idx+1; r+=12; events.append(f"Survivor {carry} picked up")
        if pos==self.base and carry:
            mask|=1<<(carry-1); events.append(f"Survivor {carry} evacuated")
            carry=0; r+=65
        done=mask==self.all_rescued
        if done:
            r+=80; events.append("Mission accomplished")
        return (pos,mask,carry,battery),r,done,"; ".join(events) or "Moved"

def state_key(state): return ",".join(map(str,state))

class Agent:
    def __init__(self):
        self.q={}
        self.visits={}
    def vals(self,s):
        return self.q.get(s,[0.,0.,0.,0.])
    def act(self,s,rng,epsilon=0.0):
        if epsilon and rng.random()<epsilon:return rng.randrange(4)
        q=self.vals(s); mx=max(q); ties=[a for a,v in enumerate(q) if abs(v-mx)<1e-10]
        return rng.choice(ties) if epsilon else ties[0]
    def learn(self,s,a,r,nxt,done):
        row=self.q.setdefault(s,[0.,0.,0.,0.])
        target=r+(0 if done else GAMMA*max(self.vals(nxt)))
        row[a]+=ALPHA*(target-row[a])
        self.visits[s]=self.visits.get(s,0)+1

def run_episode(env,agent,rng,battery,epsilon=0,train=False,random_policy=False,trace=False):
    state=env.initial(battery)
    total=0; path=[]
    for steps in range(1,LIMIT+1):
        a=rng.randrange(4) if random_policy else agent.act(state,rng,epsilon)
        nxt,r,done,event=env.step(state,a)
        # Time limit is a truncation; no terminal bootstrap at the cap.
        if steps==LIMIT and not done:r-=35;done=True;event+="; Step limit"
        if train:agent.learn(state,a,r,nxt,done)
        if trace:path.append({"state":state,"action":a,"next":nxt,"reward":r,"event":event,"done":done})
        state=nxt;total+=r
        if done:break
    return {"success":state[1]==env.all_rescued,"rescued":state[1].bit_count(),"steps":steps,
        "reward":total,"state":state,"trace":path}

def evaluate(env,agent,seed=7227,n=120,random_policy=False):
    start_rng=random.Random(seed)
    starts=[start_rng.randint(12,BATTERY_MAX) for _ in range(n)]
    rng=random.Random(seed+1)
    results=[run_episode(env,agent,rng,b,random_policy=random_policy) for b in starts]
    wins=[x for x in results if x['success']]
    return {"n":n,"successes":len(wins),"success_rate":round(len(wins)*100/n,2),
        "mean_reward":round(sum(x['reward'] for x in results)/n,2),
        "mean_rescued":round(sum(x['rescued'] for x in results)/n,3),
        "mean_steps_success":round(sum(x['steps'] for x in wins)/len(wins),2) if wins else None}

def train(env,episodes,seed):
    rng=random.Random(seed); agent=Agent()
    points=sorted(set([0,episodes]+[i for i in (100,500,1000,2500,5000,10000,20000,30000,40000,60000,80000) if i<=episodes]))
    history=[{"episode":0,"epsilon":1,**evaluate(env,agent,seed=9001,n=84)}]
    eps=1
    for i in range(1,episodes+1):
        eps=max(.08,1-.92*i/(episodes*.80))
        run_episode(env,agent,rng,rng.randint(12,BATTERY_MAX),epsilon=eps,train=True)
        if i in points:history.append({"episode":i,"epsilon":round(eps,4),**evaluate(env,agent,seed=9001,n=84)})
    final=evaluate(env,agent); baseline=evaluate(env,agent,random_policy=True)
    demos=[run_episode(env,agent,random.Random(4111),b,trace=True) for b in range(12,19)]
    print(env.spec['name'], 'states',len(agent.q),'updates',sum(agent.visits.values()), 'final',final,'baseline',baseline,flush=True)
    print("Greedy mission routes:",[(b,d['success'],d['steps'],d['reward']) for b,d in zip(range(12,19),demos)],flush=True)
    print("Checkpoints:",[(x['episode'],x['success_rate'],x['mean_reward']) for x in history],flush=True)
    return agent,{"name":env.spec["name"],"description":env.spec["description"],"grid":env.grid,
        "episodes":episodes,"seed":seed,"states":len(agent.q),"updates":sum(agent.visits.values()),
        "history":history,"trained":final,"baseline":baseline,"q":{state_key(s):vs for s,vs in agent.q.items()},
        "visits":{state_key(s):n for s,n in agent.visits.items()}}

def load(path,level=0):
    text=Path(path).read_text(encoding='utf-8').strip()
    data=json.loads(text.removeprefix("window.ROBO_DATA=").rstrip(";"))
    leveldata=data["levels"][level]
    agent=Agent()
    agent.q={tuple(map(int,k.split(","))):v for k,v in leveldata["q"].items()}
    agent.visits={tuple(map(int,k.split(","))):v for k,v in leveldata["visits"].items()}
    return Environment(leveldata),agent,data

def print_map(env,s):
    b=list(env.tiles);p,mask,carry,energy=s
    for i,loc in enumerate(env.survivors):
        if mask>>i&1 or carry==i+1:b[loc]="."
    b[p]="R"
    print("\n".join(" ".join(b[i:i+env.width]) for i in range(0,len(b),env.width)))
    print("Battery",energy,"/18; evacuated",mask.bit_count(),"/",len(env.survivors),"carrying",carry or "none")

def play(env,agent,manual=False):
    s=env.initial();total=0;rng=random.Random(4111)
    for n in range(1,LIMIT+1):
        print_map(env,s)
        if manual:
            cmd=input("Move W/A/S/D (or q to quit): ").strip().lower()
            if cmd=="q":return
            if cmd not in "wasd" or len(cmd)!=1:continue
            a={"w":0,"d":1,"s":2,"a":3}[cmd]
        else:
            a=agent.act(s,rng);print("Q:",[round(x,2) for x in agent.vals(s)],"chosen:",ACTIONS[a])
        s,r,done,event=env.step(s,a)
        if n==LIMIT and not done:done=True;r-=35;event+="; Step limit"
        total+=r
        print("Reward",r,"Total",total,"Event",event)
        if done:break
    print_map(env,s);print("MISSION SUCCESS" if s[1]==env.all_rescued else "MISSION ENDED")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--train",type=int,metavar="EPISODES_PER_LEVEL")
    p.add_argument("--output",default="model.js")
    p.add_argument("--model",default="model.js")
    p.add_argument("--level",type=int,choices=range(1,len(MAPS)+1),default=1)
    p.add_argument("--manual",action="store_true")
    a=p.parse_args()
    if a.train:
        start=time.perf_counter()
        data={"alpha":ALPHA,"gamma":GAMMA,"epsilon_end":.08,"battery_max":BATTERY_MAX,"limit":LIMIT,
            "levels":[train(Environment(spec),a.train,4111+i)[1] for i,spec in enumerate(MAPS)]}
        Path(a.output).write_text("window.ROBO_DATA="+json.dumps(data,separators=(",",":"))+";\n",encoding='utf-8')
        print("Training seconds:",round(time.perf_counter()-start,2))
    else:
        env,agent,_=load(a.model,a.level-1);play(env,agent,a.manual)
if __name__=="__main__":main()
