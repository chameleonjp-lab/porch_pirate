# 置き配トラップ | Porch Pirate の修正ガイド

ゲームはリポジトリ直下の `index.html` から起動します。開発時はそのまま起動できます。素材を作り直す必要があるときだけ `tools/` を使います。

## 変更したい内容から探す

| 変更したい内容 | 主に見る場所 |
| --- | --- |
| 開始、監視、一時停止、結果の切り替え | [src/app.mjs](../src/app.mjs) が進行を管理し、[src/main.mjs](../src/main.mjs) が画面と描画を接続します。 |
| 得点、解放条件、来訪者、インクの判定 | [src/game/](../src/game/) の `core.mjs`、`cast.mjs`、`play-rules.mjs`、`paint-contact.mjs` を確認します。 |
| 歩行、箱の持ち上げ、破裂後の反応 | [src/animation/](../src/animation/) で動きを決めます。人物や車の外観、玄関の背景、飛沫は [src/render/](../src/render/) が描きます。 |
| セリフ、口の動き、足音、効果音 | [src/audio/](../src/audio/) で再生を制御します。音声自体は [assets/sound/](../assets/sound/) にあります。 |
| ボタン配置、縦横の切り替え、拡大 | [styles/game.css](../styles/game.css) と [src/ui/viewport.mjs](../src/ui/viewport.mjs) を確認します。 |
| 共有画像と投稿文 | [src/ui/share.mjs](../src/ui/share.mjs) がその日の結果を作ります。ホームとリンク用には [固定画像](../assets/art/share-frame.jpg) を使います。 |
| 進捗、解放状況、古い記録の読み込み | [src/save/](../src/save/) で読み書きと記録形式を管理します。変更時は過去の記録が読めることも確認します。 |

画像は [assets/art/](../assets/art/)、人物モデルは [assets/models/](../assets/models/) にまとめています。素材の出典は [ASSET-NOTES.txt](../assets/models/ASSET-NOTES.txt)、描画ライブラリのライセンスは [THREE-LICENSE.txt](../vendor/three/THREE-LICENSE.txt) にあります。

## 動作確認

リポジトリ直下で Node.js 24 の `node --test tests/*.test.mjs` を実行します。画面を手元で開くときは、同じ場所で `python3 -m http.server 8000 --bind 127.0.0.1` を実行し、ブラウザで `http://127.0.0.1:8000/` を開きます。

[場面ごとの確認画面](../review/scenes.html) では人物、箱、車などを切り替えられます。[音声の確認動画](../review/reactions.html) は本編の起動時には読み込みません。得点画面では、その日最後に箱が破裂した場面が画像に入り、全員見送った日は玄関が写ることを確認します。

## 配信先とリンク

GitHub Pages の公開元は GitHub Actions です。変更案の段階でテストと公開設定の確認を行い、main で合格すると本編・素材・確認ページを配信します。設定で取得した公開先が次のいずれかに一致する場合だけ、検索用URLとSNS用画像のURLを生成します。

- https://chameleonjp-lab.github.io/porch_pirate/
- https://chameleonjp.com/porch_pirate/

ゲームには独自ドメインを個別に設定しません。アカウントのドメイン変更後や元に戻す際には、Actions の「Verify and publish Porch Pirate」を main で再実行します。配信先とページのソースにある正規URL、共有画像、本編のシェア先を確認します。ゲーム内のシェアは表示中の公開先にすぐ追従します。

ブラウザの記録はサイトごとに分かれます。切り替え前に実験場の記録引き継ぎ画面で「置き配トラップ」を選び、保存ファイルを確認してください。新サイトではゲームを進める前に復元します。本人限定の試作サイトの記録は対象外です。
