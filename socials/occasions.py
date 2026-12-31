"""US editorial dates. Keep one-off sporting events tied to their confirmed year."""


# These are features about the archive, not claims about today's order.
BAYLESS_DINNER = 'meal/2010-05-19-the-white-house-east-room'
ANNUAL = {
    '05-19': ('On this day in 2010, Rick Bayless and Cristeta Comerford put Oregon wagyu in Oaxacan black mole on the White House menu for Mexico’s state dinner.\n\nThe after-dinner entertainment? Beyoncé.', BAYLESS_DINNER),
    '01-20': ('At his first inaugural lunch in 2009, Obama had a menu inspired by Lincoln. Seafood stew came first, then pheasant and duck. What would you serve at yours?', 'meal/2009-01-20-inaugural-luncheon-statuary-hall-us-capitol'),
    '02-09': ('National Pizza Day. Obama ordered a large pizza at The Sink in Boulder. Where would you send him for a slice?', 'meal/2012-04-24-the-sink'),
    '02-14': ('Two Valentine’s dinners, a year apart. Barack and Michelle went to Vermilion in Alexandria in 2012 and minibar in DC in 2013. Which would you book?', 'collection/michelle'),
    '03-15': ('Zingerman’s opened in Ann Arbor in March 1982. More than three decades later Obama stopped in for a sandwich. What’s your usual order there?', 'meal/2014-04-02-zingerman-s-delicatessen'),
    '05-16': ('National Barbecue Day. You have a free afternoon in Austin. Are you heading to Franklin or Stubb’s? Obama tried both.', 'stats/barbecue'),
    '05-23': ('The $6 dinner in Hanoi is the one everyone remembers. What else did Obama eat on his trip to Vietnam?', 'collection/vietnam-2016-05'),
    '05-28': ('National Hamburger Day. Obama had burgers with Joe Biden and with the Russian president. Who would you take for a burger?', 'collection/burgers'),
    '06-25': ('For Anthony Bourdain’s birthday, the Hanoi dinner I keep coming back to. Two plastic stools, bún chả and a $6 check.', 'meal/2016-05-23-bun-cha-huong-lien'),
    '07-04': ('Build a Fourth of July plate from the archive. I’m starting with Austin barbecue. What would you bring?', 'stats/barbecue'),
    '07-10': ('Franklin wasn’t Obama’s only Austin barbecue stop. A year earlier he went to Stubb’s. Which one gets your vote?', 'stats/barbecue'),
    '07-29': ('National Chicken Wing Day. At Duff’s near Buffalo, Obama went for five regular and five extra spicy. How hot would you go?', 'meal/2010-05-13-duff-s-famous-wings'),
    '08-04': ('Three Obama birthday dinners in DC. Rasika West End at 52, Rose’s Luxury at 54 and Fiola Mare at 55. Where did he eat on your birthday?', ''),
    '09-29': ('National Coffee Day. Obama stopped at Parkville Coffee in Missouri and picked up drinks for the other customers. His own order included iced tea.', 'meal/2014-07-30-parkville-coffee'),
    '10-03': ('For Barack and Michelle’s wedding anniversary, I pulled together the meals they shared as president and first lady. Where would you go for a date?', 'collection/michelle'),
    '12-24': ('Christmas Eve in Honolulu. In 2016 Obama went to Side Street Inn for lunch, then to an escape room. Here are more of his Honolulu stops.', 'city/honolulu'),
}
SPORTS = {
    '2027-02-14': '2010-05-13-duff-s-famous-wings',
    '2027-03-16': ('March Madness starts today. Pick a college town lunch. A sandwich at Zingerman’s in Ann Arbor or pizza at The Sink in Boulder?', 'map'),
    '2027-07-13': ('Heading to Wrigley for the All-Star Game? If you have a day to explore Chicago, here are Obama’s stops across the city.', 'city/chicago'),
}
MIDWEEK = [
    ('In Ottawa a bakery renamed a cookie after Obama stopped by. What would a bakery in your town name after him?', 'meal/2009-02-19-le-moulin-de-provence-byward-market'),
    ('Barbecue, burgers or ice cream? I counted how often each turns up in the archive. Which do you think wins?', 'stats'),
    ('If you could join one presidential dinner, who would you want across the table?', 'collection/world-leaders'),
    ('I’d start a presidential food tour in Chicago. Which city should come next?', 'guides'),
]
WEEKEND = [
    ('I looked up what Obama ate in Bar Harbor, Maine, and accidentally planned a weekend.\n\n🦞 Lobster at Stewman’s\n🍦 A coconut cone at Mount Desert Island Ice Cream\n🥘 Paella at Havana\n\nHe had room for tres leches cake, too.', 'city/bar-harbor'),
    ('Sunday question. Which restaurant would you go back to four times? These are the places Obama did.', 'collection/regulars'),
    ('One meal in Honolulu. Where would you start?', 'city/honolulu'),
    ('How far would you have to walk to get to the closest place Obama ate?', 'near'),
]


def occasion(day):
    if day.isoformat() == '2027-01-11':
        return ('I got distracted by dessert on the menu Rick Bayless and Cristeta Comerford put together for Obama’s 2010 state dinner for Mexico.\n\n🥧 Chocolate-cajeta tart\n🍨 Goat cheese ice cream\n\nThen Beyoncé performed.', BAYLESS_DINNER)
    code = day.strftime('%m-%d')
    week = (day.day - 1) // 7 + 1
    slot = day.month, week, day.weekday()
    if code == '12-30':
        return (f'Obama Eats Wrapped {day.year}\n\nIn 2013, Obama told a child his favourite food was broccoli.\n\nI checked eight years of meals.\n\n🥦 Orders I could find: zero.\n\nA former aide says he ate it all the time on the road.', 'stats/broccoli')
    if code in ANNUAL:
        return ANNUAL[code]
    event = SPORTS.get(day.isoformat())
    if isinstance(event, tuple):
        return event
    if slot == (2,3,0):
        return ('Presidents’ Day road trip. Pick one place on Obama’s map for breakfast, one for lunch and one for dinner. Can you do all three in your city?', 'map')
    if slot == (7,3,6):
        return ('National Ice Cream Day. Obama stopped at Mount Desert Island Ice Cream in Bar Harbor. What’s the one scoop worth a detour in your town?', 'stats/ice-cream')
    if day.isoformat() == '2027-07-21':
        return ('National Hot Dog Day. At The Varsity in Atlanta, Obama and his staff ordered five chili dogs and four hot dogs. What goes on yours?', 'meal/2012-06-26-the-varsity')
    if slot == (8,1,4):
        return ('International Beer Day. Which presidential beer would you pick? I went through the archive to find the ones that made the record.', 'stats/beer')
    if day.month == 11 and day.weekday() == 1 and 2 <= day.day <= 8:
        return ('Election Day reading. Follow the 2012 campaign as a series of meal stops. Where did the campaign trail pass near you?', 'timeline')
    if slot == (11,4,3):
        return ('Thanksgiving at the White House in 2015 included two stuffings. Cornbread with chorizo or oyster stuffing. Which one gets a spot on your plate?', 'meal/2015-11-26-the-white-house')
    return None
