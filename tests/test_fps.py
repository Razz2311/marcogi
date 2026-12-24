import sys
import unittest
from unittest.mock import patch
sys.path.insert(0, 'src/macro')
from fps_monitor import Frames


class Counter(unittest.TestCase):
    def test_rates(self):
        for rate in [30, 60, 90, 120, 144, 240]:
            counter = Frames()
            counter.read(['Application,SwapChainAddress,MsBetweenPresents'] +
                         ['GenshinImpact.exe,A,'+str(1000/rate)]*rate +
                         ['GenshinImpact.exe,B,50']*5)
            self.assertEqual(counter.fps(),rate)

    def test_no_stale_values(self):
        counter = Frames()
        with patch('time.monotonic', return_value=1):
            counter.read(['warning','SwapChainAddress,MsBetweenPresents','a,NaN','b,N/A','b,0'])
            self.assertIsNone(counter.fps())
            counter.read(['MsBetweenPresents,SwapChainAddress']+['10,B']*50)
            self.assertEqual(counter.fps(),100)
        with patch('time.monotonic',return_value=3):
            self.assertIsNone(counter.fps())


if __name__ == '__main__':
    unittest.main()
