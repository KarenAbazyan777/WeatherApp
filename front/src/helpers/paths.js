// Page address for a city: cityPath('now', 'New York') -> "/now/New%20York".
// The name is encoded, so a "/", "%", "?" or "#" typed in the search box can't
// break the route. React Router decodes it again in useParams().
export const cityPath = (page, city, date) =>
    `/${page}/${encodeURIComponent(city)}${date ? `/${date}` : ''}`;
