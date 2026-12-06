import careerMascot from '../../assets/mascot.webp'
import careerRoadImage from '../../assets/career-roadmap-road.png'
import careerRoadmapBackground from '../../assets/career-roadmap-background.webp'
import '../../styles/roadmap-artwork.css'

function RoadmapArtwork() {
  return (
    <div className="shared-roadmap-artwork" aria-hidden="true">
      <img
        className="shared-roadmap-light-artwork"
        src={careerRoadmapBackground}
        alt=""
      />

      <div className="shared-roadmap-dark-artwork">
        <img
          className="shared-roadmap-road"
          src={careerRoadImage}
          alt=""
        />

        <svg
          className="shared-roadmap-pin"
          viewBox="410 534 90 131"
          preserveAspectRatio="none"
        >
          <path d="M455 665 C426 625 410 598 410 579 A45 45 0 1 1 500 579 C500 598 484 625 455 665 Z" />
          <circle cx="455" cy="579" r="30" />
        </svg>

        <img
          className="shared-roadmap-mascot"
          src={careerMascot}
          alt=""
        />
      </div>
    </div>
  )
}

export default RoadmapArtwork
