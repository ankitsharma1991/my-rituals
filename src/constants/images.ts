import courtyardImg from '../assets/images/ritual_hero_courtyard_1794727919698.jpg';
import scholarOneImg from '../assets/images/practitioner_scholar_one_1794727920302.jpg';
import elderTwoImg from '../assets/images/practitioner_elder_two_1794727921656.jpg';
import pastorThreeImg from '../assets/images/practitioner_pastor_three_1794727921585.jpg';
import gatheringImg from '../assets/images/event_community_gathering_1794727923082.jpg';
import studyDeskImg from '../assets/images/learning_study_desk_1794727922197.jpg';

export const IMAGE_REGISTRY: Record<string, string> = {
  courtyard: courtyardImg,
  scholar_one: scholarOneImg,
  elder_two: elderTwoImg,
  pastor_three: pastorThreeImg,
  gathering: gatheringImg,
  study_desk: studyDeskImg,
};

export function resolveImage(key: string | undefined): string {
  if (!key) return courtyardImg;
  return IMAGE_REGISTRY[key] ?? courtyardImg;
}
