import React from 'react';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero';
import Sketchbook from '../components/Sketchbook';
import Communities from '../components/Communities';
import Events from '../components/Events';
import Meetups from '../components/Meetups';
import Achievements from '../components/Achievements';
import VideoFeed from '../components/VideoFeed';
import JoinWhatsApp from '../components/JoinWhatsApp';
import WarmthBanner from '../components/WarmthBanner';

const Home = () => {
    return (
        <div className="bg-black">
            <Hero />

            {/* Project Warmth drive banner: remove this line after the drive */}
            <WarmthBanner />

            {/* Field-journal sketchbook — know more about the Nilgiri forest */}
            <Sketchbook />

            {/* These components are now in preview mode for the Home page */}
            <VideoFeed />
            <Events isPreview={true} />
            <Meetups isPreview={true} />
            <Achievements isPreview={true} />

            {/* Communities carousel section */}
            <Communities />

            {/* Community page link for more details */}
            <div className="py-20 flex flex-col items-center">
                <Link to="/community" className="explore-button-animated mb-10">
                    EXPLORE ALL COMMUNITIES
                </Link>
            </div>

            <JoinWhatsApp />
        </div>
    );
};

export default Home;
