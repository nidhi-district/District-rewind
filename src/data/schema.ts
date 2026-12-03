export type LOB = 'dining' | 'movies' | 'shopping' | 'play' | 'events' | 'salon'

export interface UserWrapData {
  user: { firstName: string; homeLocality: string; firstDistrictDate: string; firstDistrictVenue: string }
  totals: {
    outings: number; amountSaved: number; topWeekday: string; topWeekdayPct: number
    busiestWeek?: { label: string; dinners: number; movies: number; salon: number }
  }
  dining?: {
    visits: number; cuisines: string[]; topRestaurants: { name: string; visits: number }[]
    localities: string[]; kmTravelled: number; biggestTable: number; condeNastTop50Count: number
  }
  movies?: {
    count: number; hours: number; topCinema?: { name: string; visits: number }
    fdfsCount: number; lateShows: number; popularMovie?: { title: string; audience: string }
  }
  shopping?: { visits: number; topCategory?: { name: string; stores: number }; malls: string[]; peakMonth?: string }
  play?: { bookings: number; hours: number; topSport: string; sportsTried: string[]; earlySlots: number; calories: number }
  events?: { count: number; topType: string; hoursOfTopType: number; biggestEvent?: { name: string; audience: string }; activityGenres: string[] }
  salon?: { sessions: number; hours: number }
  identity: {
    goingOutAge: number; ageLine: string; foodCity: string; foodCityLine: string
    soulPincode: string; soulLocality: string; spiritAnimal: string; spiritLine: string; redFlag: string
  }
  finale: {
    filmTitle: string; filmLine: string; persona: string; award: string
    serial: string; totalWraps: string; prophecy: string; untriedLOB?: LOB
  }
}
