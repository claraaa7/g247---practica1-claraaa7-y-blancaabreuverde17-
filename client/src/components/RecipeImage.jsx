import { imageFor } from '../lib/recipeImages.js';

// La imagen es decorativa (el título ya está al lado), por eso alt vacío.
export default function RecipeImage({ recipe, size = 64 }) {
  return <img className="recipe-img" src={imageFor(recipe)} alt="" width={size} height={size} />;
}