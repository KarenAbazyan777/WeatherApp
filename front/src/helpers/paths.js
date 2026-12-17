// Page address for a city: cityPath('now', 'New York') -> "/now/New%20York".
// The name is encoded, so a "/", "%", "?" or "#" typed in the search box can't
// break the route. React Router decodes it again in useParams().
// A comma is safe in a path, so it stays readable: "/weekly/London,UK", not "London%2CUK".
export const cityPath = (page, city, date) =>
    `/${page}/${encodeURIComponent(city).replace(/%2C/g, ',')}${date ? `/${date}` : ''}`;
