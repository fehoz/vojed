# vojed examples

Worked examples for vojed: each one shows a small input with a sha1 collide problem and the exact report it produces.

## Example 1

```
$ vojed sample1.txt
vojed: digest 1: fix (sha1 collide)
```

Exit status: 1.

## Example 2

```
$ vojed sample2.txt
vojed: digest 2: ok (sha1 collide)
```

Exit status: 0.

## Example 3

```
$ vojed sample3.txt
vojed: digest 3: ok (sha1 collide)
```

Exit status: 0.

