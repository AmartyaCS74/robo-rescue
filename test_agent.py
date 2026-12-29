import unittest, random
from pathlib import Path
from agent import *
class TestAgent(unittest.TestCase):
    def test_rubble(self):
        e=Environment(MAPS[0]);s=e.initial()
        n,r,d,event=e.step(s,0)
        self.assertEqual(n[0],s[0]);self.assertIn("Blocked",event);self.assertEqual(r,-7)
    def test_fire_and_battery(self):
        e=Environment(MAPS[0])
        n,r,d,event=e.step((6,0,0,7),1)
        self.assertEqual(n[3],4);self.assertEqual(r,-15)
        n,r,d,event=e.step((6,0,0,2),1)
        self.assertTrue(d);self.assertEqual(n[3],0)
    def test_pickup_evacuation(self):
        e=Environment(MAPS[0]);v=e.survivors[0]
        n,r,d,event=e.step((v+8,0,0,18),0)
        self.assertEqual(n[2],1);self.assertEqual(r,11)
        n,r,d,event=e.step((e.base+1,2,1,10),3)
        self.assertEqual(n[1],3);self.assertEqual(n[2],0);self.assertTrue(d);self.assertEqual(r,144)
    def test_charging(self):
        e=Environment(MAPS[0])
        n,r,d,event=e.step((2*8+2,0,0,5),1)
        self.assertEqual(n[3],18);self.assertEqual(r,2)
    def test_q_update(self):
        a=Agent(); s=(0,0,0,18);n=(1,0,0,17)
        a.learn(s,1,10,n,True);self.assertAlmostEqual(a.vals(s)[1],2.2)
        a.q[n]=[1.,4.,2.,0.]
        a.learn(s,1,2,n,False)
        self.assertAlmostEqual(a.vals(s)[1],2.2+.22*(2+.96*4-2.2))
    def test_trained_model(self):
        path=Path("model.js") if Path("model.js").exists() else Path("dist/model.js")
        for level in range(len(MAPS)):
            e,a,d=load(path,level)
            for energy in range(12,19):
                x=run_episode(e,a,random.Random(1),energy)
                self.assertTrue(x["success"],(level,energy,x))
            self.assertTrue(d["levels"][level]["trained"]["success_rate"]>d["levels"][level]["baseline"]["success_rate"])
if __name__=="__main__":unittest.main()
