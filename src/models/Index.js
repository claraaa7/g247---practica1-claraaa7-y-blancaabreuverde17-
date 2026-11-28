'use strict';
// Punto único donde se conectan los modelos con la base de datos real.
const { db } = require('../db');
const { createRecipeModel } = require('./recipeModel');
const { createUserModel } = require('./userModel');

module.exports = {
  recipes: createRecipeModel(db),
  users: createUserModel(db),
};