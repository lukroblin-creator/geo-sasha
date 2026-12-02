import { useMemo, useState } from 'react'
import { useLanguage } from '../data/i18n'
import { quizRegions, type QuizRegion } from '../data/quiz/countryContinents'
import type { QuizSetup } from '../data/quiz/quizConfiguration'
import { createTerritoryMapQuizQuestions } from '../data/quiz/territoryQuiz'
import { world10mMap } from '../data/world'
import {
  getSimpleQuizCountryPool,
  type SimpleQuizCategory,
  type SimpleQuizDifficulty,
  type SimpleQuizPlayStyle
} from '../data/quiz/simpleQuiz'
import {
  createSimpleMarineQuizQuestions,
  type SimpleMarineQuizQuestion
} from '../data/quiz/simpleMarineQuiz'

export type { SimpleQuizCategory, SimpleQuizPlayStyle } from '../data/quiz/simpleQuiz'

type SimpleQuizSetupProps = {
  availableCountryAlpha2s: readonly string[]
  onStart: (configuration: {
    setup: QuizSetup
    difficulty: SimpleQuizDifficulty
    category: SimpleQuizCategory
    playStyle: SimpleQuizPlayStyle
    choiceCount: number
    showChoicesAtStart: boolean
    eligibleAlpha2s: string[]
    eligibleTerritoryEntityIds: string[]
    marineQuestions: SimpleMarineQuizQuestion[]
  }) => void
}

export function SimpleQuizSetup({
  availableCountryAlpha2s,
  onStart
}: SimpleQuizSetupProps): React.JSX.Element {
  const { language, t } = useLanguage()
  const [category, setCategory] = useState<SimpleQuizCategory>('country')
  const [playStyle, setPlayStyle] = useState<SimpleQuizPlayStyle>('find')
  const [region, setRegion] = useState<QuizRegion>('world')
  const [difficulty, setDifficulty] = useState<SimpleQuizDifficulty>('easy')
  const [choiceCount, setChoiceCount] = useState(4)
  const [showChoicesAtStart, setShowChoicesAtStart] = useState(true)
  const [includeTerritories, setIncludeTerritories] = useState(false)
  const eligibleAlpha2s = getSimpleQuizCountryPool(availableCountryAlpha2s, region, difficulty)
  const marineQuestions = useMemo(
    () => createSimpleMarineQuizQuestions(region, difficulty, language),
    [difficulty, language, region]
  )
  const allTerritoryQuestions =
    includeTerritories && category !== 'marine'
      ? createTerritoryMapQuizQuestions(
          language,
          {
            region,
            countryNameClue: category === 'country',
            capitalClue: category === 'capital',
            flagClue: category === 'flag',
            onlyMapAnswer: true,
            hasSupplementalContent: false
          },
          world10mMap.features
        )
      : []
  const difficultyFraction = difficulty === 'easy' ? 0.2 : difficulty === 'medium' ? 0.5 : 1
  const territoryQuestions = [...allTerritoryQuestions]
    .sort((first, second) => (second.territoryAreaKm2 ?? 0) - (first.territoryAreaKm2 ?? 0))
    .slice(0, Math.ceil(allTerritoryQuestions.length * difficultyFraction))
  const availableCountryCount =
    category === 'marine'
      ? marineQuestions.length
      : eligibleAlpha2s.length + territoryQuestions.length

  const start = (): void => {
    const clue = {
      countryOnMap: false,
      flag: category === 'flag',
      countryName: category === 'country',
      capital: category === 'capital'
    }
    onStart({
      setup: {
        region,
        questionCount: availableCountryCount,
        includeTerritories,
        clues: clue,
        answers: { countryOnMap: true, countryName: false, capital: false, flag: false }
      },
      difficulty,
      category,
      playStyle,
      choiceCount,
      showChoicesAtStart,
      eligibleAlpha2s,
      eligibleTerritoryEntityIds: territoryQuestions.flatMap((question) =>
        question.entityId ? [question.entityId] : []
      ),
      marineQuestions
    })
  }

  return (
    <section className="simple-quiz-setup" aria-label={t('Mode simple')}>
      <header className="simple-quiz-heading">
        <span>{t('MODE SIMPLE')}</span>
        <h2>{t('Choisis ta partie')}</h2>
        <p>{t('Quelques choix rapides, puis tu joues directement sur la carte.')}</p>
      </header>

      <fieldset className="simple-quiz-section">
        <legend>{t('Qu’est-ce que tu veux retrouver ?')}</legend>
        <div className="simple-quiz-card-grid">
          {(
            [
              [
                'country',
                'Pays',
                includeTerritories
                  ? 'Trouve le pays ou territoire indiqué.'
                  : 'Trouve le pays indiqué.'
              ],
              [
                'capital',
                'Capitales',
                includeTerritories
                  ? 'Lis une capitale et trouve son pays ou territoire.'
                  : 'Lis une capitale et trouve son pays.'
              ],
              ['flag', 'Drapeaux', 'Observe un drapeau et trouve son pays.'],
              ['marine', 'Océans et mers', 'Repère une étendue d’eau sur la carte.']
            ] as const
          ).map(([id, label, description]) => (
            <button
              key={id}
              className={`simple-quiz-card${category === id ? ' is-selected' : ''}`}
              type="button"
              aria-pressed={category === id}
              onClick={() => setCategory(id)}
            >
              <strong>{t(label)}</strong>
              <span>{t(description)}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="simple-quiz-section">
        <legend>{t('Comment veux-tu jouer ?')}</legend>
        <div className="simple-quiz-choice-row">
          {(
            [
              ['find', 'Trouver', 'Clique sur le bon pays.'],
              ['eliminate', 'Éliminer', 'Les éléments déjà trouvés restent atténués.'],
              ['choices', 'Propositions', 'Affiche des réponses possibles.']
            ] as const
          ).map(([id, label, description]) => (
            <label
              className={`simple-quiz-style${playStyle === id ? ' is-selected' : ''}`}
              key={id}
            >
              <input
                type="radio"
                name="simple-quiz-play-style"
                value={id}
                checked={playStyle === id}
                onChange={() => setPlayStyle(id)}
              />
              <strong>{t(label)}</strong>
              <span>{t(description)}</span>
            </label>
          ))}
        </div>
        {playStyle === 'choices' && (
          <div className="simple-quiz-proposal-options">
            <label>
              <span>{t('Nombre de propositions')}</span>
              <select
                value={choiceCount}
                onChange={(event) => setChoiceCount(Number(event.target.value))}
              >
                {[2, 3, 4, 5, 6, 8].map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </select>
            </label>
            <label className="simple-quiz-checkbox">
              <input
                type="checkbox"
                checked={showChoicesAtStart}
                onChange={(event) => setShowChoicesAtStart(event.target.checked)}
              />
              <span>{t('Afficher les propositions dès le début')}</span>
            </label>
            {!showChoicesAtStart && (
              <small>{t('Tu pourras les afficher avec un bouton pendant la partie.')}</small>
            )}
          </div>
        )}
      </fieldset>

      <div className="simple-quiz-region-difficulty">
        <label className="simple-quiz-section simple-quiz-region">
          <span>{t('Zone géographique')}</span>
          <select value={region} onChange={(event) => setRegion(event.target.value as QuizRegion)}>
            {quizRegions.map((item) => (
              <option key={item.id} value={item.id}>
                {t(item.label)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="simple-quiz-section">
          <legend>{t('Difficulté')}</legend>
          <div className="simple-quiz-difficulty-row">
            {(
              [
                [
                  'easy',
                  'Facile',
                  category === 'marine'
                    ? 'Les 20 % plus grandes étendues'
                    : includeTerritories
                      ? 'Les 20 % plus grandes cibles cartographiques'
                      : 'Les 20 % plus grands pays'
                ],
                [
                  'medium',
                  'Moyen',
                  category === 'marine'
                    ? 'Les 50 % plus grandes étendues'
                    : includeTerritories
                      ? 'Les 50 % plus grandes cibles cartographiques'
                      : 'Les 50 % plus grands pays'
                ],
                [
                  'expert',
                  'Expert',
                  category === 'marine'
                    ? 'Toutes les étendues'
                    : includeTerritories
                      ? 'Tous les pays et territoires compatibles'
                      : 'Tous les pays'
                ]
              ] as const
            ).map(([id, label, description]) => (
              <button
                key={id}
                className={difficulty === id ? 'is-selected' : undefined}
                type="button"
                aria-pressed={difficulty === id}
                onClick={() => setDifficulty(id)}
              >
                <strong>{t(label)}</strong>
                <span>{t(description)}</span>
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {category !== 'marine' && (
        <div className="simple-quiz-proposal-options">
          <label className="simple-quiz-checkbox">
            <input
              type="checkbox"
              checked={includeTerritories}
              onChange={(event) => setIncludeTerritories(event.target.checked)}
            />
            <span>{t('Inclure les territoires')}</span>
          </label>
          {includeTerritories && category === 'flag' && (
            <small>
              {t(
                'Les territoires sont exclus de ce format : aucun pool de drapeaux territoriaux n’est défini.'
              )}
            </small>
          )}
          {includeTerritories && category === 'capital' && (
            <small>{t('Seuls les territoires avec une capitale documentée sont inclus.')}</small>
          )}
          {includeTerritories && playStyle === 'choices' && (
            <small>
              {t(
                'Les territoires ajoutés se répondent sur la carte ; les propositions restent limitées aux pays.'
              )}
            </small>
          )}
        </div>
      )}

      <footer className="simple-quiz-footer">
        <span>
          {availableCountryCount}{' '}
          {t(
            category === 'marine'
              ? 'mers et océans dans cette partie'
              : includeTerritories && territoryQuestions.length > 0
                ? 'pays et territoires dans cette partie'
                : 'pays dans cette partie'
          )}
        </span>
        <button
          className="quiz-start-button"
          type="button"
          onClick={start}
          disabled={!availableCountryCount}
        >
          {t('Jouer')}
        </button>
      </footer>
    </section>
  )
}
