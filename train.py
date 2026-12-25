"""Build the 8x8 neighbor reference set with scikit-learn."""
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier
from pathlib import Path
import json
X,y=load_digits(return_X_y=True)
train,test,labels,expected=train_test_split(X,y,test_size=0.25,random_state=21,stratify=y)
classifier=KNeighborsClassifier(n_neighbors=5).fit(train,labels)
print("Held-out accuracy on UCI Digits (not canvas sketches)",classifier.score(test,expected))
Path(__file__).with_name("model.json").write_text(json.dumps(list(zip(labels.tolist(),train.astype(int).tolist())),separators=(',',':')))

