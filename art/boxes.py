# Where each trolley picture sits in the view, in degrees: left, right, bottom, top. www/js/scene.js holds the same sums.
import math
SPAN = {10: 1.6, 25: 1.9, 50: 2.0}
def box(what, d):
    a = lambda m, r: math.degrees(math.atan2(m, r)); h = SPAN[d] + 1.45
    if what == 'cart': return (a(-1.2, d), a(1.2, d), a(-1.6, d - .3), a(1.28, d))
    if what == 'rail': return (a(-h - .35, d), a(h + 1.3, d), a(-1.68, d - .4), a(-1.0, d + 1.2))
    return (a(-1.5, d), a(7.2, d + 2.5), a(-1.66, d - .5), a(-1.6, d + 5))
