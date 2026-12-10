// "How did it go?" for an idea tried on the shoot (Starky, 10 Dec): the
// reflection helper asks about each idea from Ref this shoot tried, just
// before its own "Lessons for next time" questions; three at most, the
// latest, and none already answered. The answer goes into Lessons as a
// sentence, like any other, and is kept on the shoot with the tried idea
// (pages/shoot/idea-tried.js), so Ref shows it on the idea.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaReflectQuestions = function addIdeaReflectQuestions(ed) {
  Object.assign(ed, { ideaReflectQuestions, keepIdeaAnswers });

  // The shoot as the page holds it: its tried ideas, and the shots ticked so far.
  const openShoot = () => {
    const saved = ed.state.shoots.find(s => s.id === ed.currentShootId);
    return saved ? { ...saved, shotList: ed.currentShotList || saved.shotList } : null;
  };

  function ideaReflectQuestions() {
    return ed.ideasToAskHow(openShoot()).map(idea => {
      const plain = idea.name.trim().replace(/[.…]+$/, '');
      return {
        field: 'lessons',
        idea,
        text: `You tried the idea “${plain}”. How did it go?`,
        placeholder: 'e.g. the mirror threw too much light; try it lower next time',
        say: `On the idea “${plain}”: {a}.`,
        lower: true,
      };
    });
  }

  // Each idea answered, kept with the shoot's tried idea.
  function keepIdeaAnswers(questions, answers) {
    questions.forEach((q, i) => {
      const how = (answers[i] || '').trim();
      if (q.idea && how) ed.noteIdeaHow(ed.currentShootId, q.idea, how);
    });
  }
};
