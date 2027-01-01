import { describe, expect, it } from 'vitest'
import { ComboCounter, FEVER_COMBO, GRADE_ORDER, comboTier, grade, gradeKeys, gradeMeterLevel, isFound, milestoneLabel } from './hype'

describe('ComboCounter', () => {
  it('正解で増え、ミスで 0 に戻る。途切れた数を返す', () => {
    const c = new ComboCounter()
    c.add('correct')
    c.add('correct')
    expect(c.combo).toBe(2)
    const e = c.add('miss')
    expect(e.broken).toBe(2)
    expect(c.combo).toBe(0)
    expect(c.maxCombo).toBe(2)
  })

  it('QWERTY 位置ミスでも途切れる', () => {
    const c = new ComboCounter()
    c.add('correct')
    expect(c.add('qwerty-miss').broken).toBe(1)
    expect(c.combo).toBe(0)
  })

  it('無視された打鍵では変わらない', () => {
    const c = new ComboCounter()
    c.add('correct')
    const e = c.add('ignored')
    expect(e.combo).toBe(1)
    expect(e.broken).toBe(0)
  })

  it('FEVER_COMBO に達した打鍵でフィーバー開始、ミスで終了', () => {
    const c = new ComboCounter()
    for (let i = 1; i < FEVER_COMBO; i++) expect(c.add('correct').feverStart).toBe(false)
    expect(c.add('correct').feverStart).toBe(true)
    expect(c.fever).toBe(true)
    expect(c.add('correct').feverStart).toBe(false)
    expect(c.add('miss').feverEnd).toBe(true)
    expect(c.fever).toBe(false)
  })

  it('フィーバー前のミスでは feverEnd にならない', () => {
    const c = new ComboCounter()
    c.add('correct')
    expect(c.add('miss').feverEnd).toBe(false)
  })

  it('最大コンボを覚えている', () => {
    const c = new ComboCounter()
    for (let i = 0; i < 7; i++) c.add('correct')
    c.add('miss')
    for (let i = 0; i < 3; i++) c.add('correct')
    expect(c.maxCombo).toBe(7)
  })

  it('節目の打鍵で言葉を返す', () => {
    const c = new ComboCounter()
    const labels: (string | null)[] = []
    for (let i = 0; i < 20; i++) labels.push(c.add('correct').milestone)
    expect(labels[9]).toBe('NICE!')
    expect(labels[19]).toBe('GREAT!')
    expect(labels.filter((l) => l !== null)).toHaveLength(2)
  })
})

describe('milestoneLabel', () => {
  it('節目以外は null', () => {
    expect(milestoneLabel(1)).toBeNull()
    expect(milestoneLabel(11)).toBeNull()
    expect(milestoneLabel(120)).toBeNull()
  })

  it('最後の節目のあとは50ごとに最後の言葉', () => {
    expect(milestoneLabel(100)).toBe('GODLIKE!!!')
    expect(milestoneLabel(150)).toBe('GODLIKE!!!')
    expect(milestoneLabel(200)).toBe('GODLIKE!!!')
  })
})

describe('comboTier', () => {
  it('コンボが増えるほど段階が上がる', () => {
    expect(comboTier(0)).toBe(0)
    expect(comboTier(4)).toBe(0)
    expect(comboTier(5)).toBe(1)
    expect(comboTier(FEVER_COMBO)).toBe(2)
    expect(comboTier(30)).toBe(3)
    expect(comboTier(50)).toBe(4)
    expect(comboTier(500)).toBe(4)
  })
})

describe('isFound', () => {
  it('入れ替わったキーを、しばらく迷ってから正しく打てたときだけ', () => {
    expect(isFound('correct', true, 1500)).toBe(true)
    expect(isFound('correct', true, 500)).toBe(false)
    expect(isFound('correct', false, 1500)).toBe(false)
    expect(isFound('miss', true, 1500)).toBe(false)
  })
})

describe('grade', () => {
  it('打鍵数の基準でランクが決まる（簡単初心者モード）', () => {
    expect(grade('easy', 150)).toBe('GOD')
    expect(grade('easy', 149)).toBe('S')
    expect(grade('easy', 120)).toBe('S')
    expect(grade('easy', 119)).toBe('A')
    expect(grade('easy', 90)).toBe('A')
    expect(grade('easy', 89)).toBe('B')
    expect(grade('easy', 60)).toBe('B')
    expect(grade('easy', 59)).toBe('C')
    expect(grade('easy', 30)).toBe('C')
    expect(grade('easy', 29)).toBe('D')
  })

  it('ちょっぴり難しめモードの基準', () => {
    expect(grade('normal', 135)).toBe('GOD')
    expect(grade('normal', 134)).toBe('S')
    expect(grade('normal', 105)).toBe('S')
    expect(grade('normal', 104)).toBe('A')
    expect(grade('normal', 75)).toBe('A')
    expect(grade('normal', 74)).toBe('B')
    expect(grade('normal', 45)).toBe('B')
    expect(grade('normal', 44)).toBe('C')
    expect(grade('normal', 15)).toBe('C')
    expect(grade('normal', 14)).toBe('D')
  })

  it('激ムズカオスモードの基準', () => {
    expect(grade('chaos', 105)).toBe('GOD')
    expect(grade('chaos', 104)).toBe('S')
    expect(grade('chaos', 80)).toBe('S')
    expect(grade('chaos', 79)).toBe('A')
    expect(grade('chaos', 60)).toBe('A')
    expect(grade('chaos', 59)).toBe('B')
    expect(grade('chaos', 40)).toBe('B')
    expect(grade('chaos', 39)).toBe('C')
    expect(grade('chaos', 15)).toBe('C')
    expect(grade('chaos', 14)).toBe('D')
  })

  it('難しいモードほど同じ打鍵数でも高いランクになる', () => {
    expect(grade('easy', 80)).toBe('B')
    expect(grade('normal', 80)).toBe('A')
    expect(grade('chaos', 80)).toBe('S')
  })
})

describe('gradeKeys', () => {
  it('ミスがなければ正しい打鍵数と同じ', () => {
    expect(gradeKeys(105, 0)).toBe(105)
  })

  it('ふつうのミスの数ならほんの少しだけ下がる', () => {
    // 105打鍵・ミス30回：105 - 30 * 0.2 = 99
    expect(gradeKeys(105, 30)).toBe(99)
  })

  it('小数が出る場合は四捨五入される', () => {
    // 100 - 1 * 0.2 = 99.8 → 100、100 - 3 * 0.2 = 99.4 → 99
    expect(gradeKeys(100, 1)).toBe(100)
    expect(gradeKeys(100, 3)).toBe(99)
  })

  it('ガチャガチャ押してミスが極端に多いと大きく下がり、0未満にはならない', () => {
    expect(gradeKeys(200, 1000)).toBe(0)
    expect(gradeKeys(200, 1500)).toBe(0)
    expect(grade('easy', gradeKeys(200, 1000))).toBe('D')
  })
})

describe('gradeMeterLevel', () => {
  it('ランクの基準の打鍵数でちょうど区間の境目になる', () => {
    expect(gradeMeterLevel('easy', 0)).toBe(0)
    expect(gradeMeterLevel('easy', 30)).toBe(1)
    expect(gradeMeterLevel('easy', 45)).toBe(1.5)
    expect(gradeMeterLevel('easy', 60)).toBe(2)
    expect(gradeMeterLevel('easy', 90)).toBe(3)
    expect(gradeMeterLevel('easy', 120)).toBe(4)
    expect(gradeMeterLevel('easy', 150)).toBe(5)
    expect(gradeMeterLevel('easy', 187.5)).toBe(6)
    expect(gradeMeterLevel('easy', 999)).toBe(6)
  })

  it('整数部分がランクの位置と一致する', () => {
    for (const d of ['easy', 'normal', 'chaos'] as const) {
      for (let keys = 0; keys <= 250; keys++) {
        const level = Math.min(Math.floor(gradeMeterLevel(d, keys)), GRADE_ORDER.length - 1)
        expect(GRADE_ORDER[level]).toBe(grade(d, keys))
      }
    }
  })
})
