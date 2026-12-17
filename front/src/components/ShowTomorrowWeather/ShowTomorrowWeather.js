import React from 'react';
import HourlyDayPage from '../Forecast/HourlyDayPage';

const ShowTomorrowWeather = () => <HourlyDayPage dayIndex={1} path='tomorrow' titleKey='weather.tomorrowIn' />;

export default ShowTomorrowWeather;
